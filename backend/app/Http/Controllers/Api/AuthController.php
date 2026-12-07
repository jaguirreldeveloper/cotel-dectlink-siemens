<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Operador;
use App\Support\OperatorToken;
use App\Support\Permissions;
use Carbon\Carbon;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use OpenApi\Attributes as OA;

/**
 * Autenticación de Operadores para la aplicación COTEL DECTlink.
 *
 * @OA\Tag(name="Auth", description="Autenticación y perfiles de operadores")
 */
class AuthController extends Controller
{
    /**
     * Iniciar sesión con email y contraseña.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['nullable', 'boolean'],
        ], [
            'email.required' => 'El correo electrónico es requerido.',
            'email.email' => 'Ingrese un correo electrónico válido.',
            'password.required' => 'La contraseña es requerida.',
        ]);

        $email = strtolower(trim((string) $validated['email']));
        $operador = Operador::query()->whereRaw('lower(email) = ?', [$email])->first();

        if (! $operador instanceof Operador || ! Hash::check((string) $validated['password'], $operador->password)) {
            return response()->json([
                'message' => 'Credenciales inválidas. Verifique su correo y contraseña.',
            ], 422);
        }

        if (! $operador->activo) {
            return response()->json([
                'message' => 'Esta cuenta de operador ha sido desactivada. Contacte a la jefatura de planta externa de COTEL.',
            ], 403);
        }

        $operador->last_login_at = now()->toDateTimeString();
        $operador->save();

        $remember = (bool) ($validated['remember'] ?? false);
        $issued = OperatorToken::issue($operador, $remember);

        return response()->json([
            'token' => $issued['token'],
            'expiresAt' => $issued['expiresAt'],
            'idleTimeoutMinutes' => OperatorToken::IDLE_TIMEOUT_MINUTES,
            'operador' => $this->perfil($operador),
            'message' => 'Inicio de sesión exitoso.',
        ]);
    }

    /**
     * Obtener el perfil del operador autenticado actualmente.
     */
    public function me(Request $request): JsonResponse
    {
        $operador = OperatorToken::resolve($request);

        if (! $operador instanceof Operador) {
            return response()->json([
                'message' => 'No autenticado o sesión expirada.',
            ], 401);
        }

        return response()->json([
            'operador' => $this->perfil($operador),
            'expiresAt' => OperatorToken::expiresAt($request),
            'idleTimeoutMinutes' => OperatorToken::IDLE_TIMEOUT_MINUTES,
        ]);
    }

    /**
     * Perfil público del operador: identidad, ámbito organizacional y
     * permisos efectivos (rol + excepciones), para que el frontend use `can()`.
     *
     * @return array<string, mixed>
     */
    private function perfil(Operador $operador): array
    {
        return [
            'id' => $operador->id,
            'email' => $operador->email,
            'nombre' => $operador->nombre ?? 'Operador',
            'role' => $operador->rolCanonico(),
            'activo' => $operador->activo,
            'puesto' => $operador->puesto,
            'especialidad' => $operador->especialidad,
            'area' => $operador->area,
            'departamento' => $operador->departamento,
            'zonaId' => $operador->zona_id,
            'turno' => $operador->turno,
            'supervisorId' => $operador->supervisor_id,
            'permisos' => Permissions::para($operador),
            'lastLoginAt' => ($v = $operador->getAttribute('last_login_at')) !== null ? Carbon::parse($v)->toISOString() : null,
        ];
    }

    /**
     * Cerrar sesión.
     *
     * Rota el nonce de revocación del operador: todos los tokens emitidos
     * para su cuenta quedan inválidos de inmediato en el lado servidor,
     * además de descartarse el token en el cliente.
     */
    public function logout(Request $request): JsonResponse
    {
        $operador = OperatorToken::resolve($request);

        if ($operador instanceof Operador) {
            $operador->rotarNonceDeTokens();
        }

        return response()->json([
            'message' => 'Sesión cerrada exitosamente.',
        ]);
    }

    /**
     * Solicitar enlace de restablecimiento de contraseña.
     * Respuesta genérica para no revelar si el correo existe.
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email'],
        ], [
            'email.required' => 'El correo electrónico es requerido.',
            'email.email' => 'Ingrese un correo electrónico válido.',
        ]);

        $email = strtolower(trim((string) $validated['email']));

        try {
            $status = Password::sendResetLink(['email' => $email]);
        } catch (\Throwable $e) {
            Log::warning('No se pudo enviar enlace de restablecimiento de contraseña.', [
                'email' => $email,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'No se pudo enviar el enlace en este momento. Contacta a un administrador.',
            ], 503);
        }

        // No revelar existencia del correo.
        if ($status === Password::RESET_LINK_SENT || $status === Password::INVALID_USER) {
            return response()->json([
                'message' => 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.',
            ]);
        }

        if ($status === Password::RESET_THROTTLED) {
            return response()->json([
                'message' => 'Espera un momento antes de solicitar otro enlace.',
            ], 429);
        }

        return response()->json([
            'message' => 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.',
        ]);
    }

    /**
     * Restablecer contraseña con token.
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'token.required' => 'El token es requerido.',
            'email.required' => 'El correo electrónico es requerido.',
            'email.email' => 'Ingrese un correo electrónico válido.',
            'password.required' => 'La contraseña es requerida.',
            'password.min' => 'La contraseña debe tener al menos 8 caracteres.',
            'password.confirmed' => 'La confirmación de contraseña no coincide.',
        ]);

        $status = Password::reset(
            [
                'email' => strtolower(trim((string) $validated['email'])),
                'password' => (string) $validated['password'],
                'password_confirmation' => (string) $request->input('password_confirmation'),
                'token' => (string) $validated['token'],
            ],
            function (Operador $operador, string $password): void {
                $operador->password = Hash::make($password);
                $operador->setRememberToken(Str::random(60));
                $operador->rotarNonceDeTokens();
                $operador->save();

                event(new PasswordReset($operador));
            }
        );

        if ($status === Password::PASSWORD_RESET) {
            return response()->json([
                'message' => 'Contraseña actualizada. Ya puedes iniciar sesión.',
            ]);
        }

        $message = match ($status) {
            Password::INVALID_TOKEN => 'El enlace de restablecimiento no es válido o ya fue usado.',
            Password::INVALID_USER => 'El enlace de restablecimiento no es válido.',
            Password::RESET_THROTTLED => 'Espera un momento antes de intentar nuevamente.',
            default => 'No se pudo restablecer la contraseña.',
        };

        $code = $status === Password::RESET_THROTTLED ? 429 : 422;

        return response()->json(['message' => $message], $code);
    }
}
