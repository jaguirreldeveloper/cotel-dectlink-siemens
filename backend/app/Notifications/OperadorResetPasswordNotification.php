<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class OperadorResetPasswordNotification extends Notification
{
    use Queueable;

    public function __construct(public string $token) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $frontend = rtrim((string) (config('app.frontend_url') ?: config('app.url') ?: 'http://127.0.0.1:5173'), '/');
        $email = rawurlencode((string) $notifiable->getEmailForPasswordReset());
        $token = rawurlencode($this->token);
        $url = $frontend.'/restablecer-clave?token='.$token.'&email='.$email;
        $expire = (int) config('auth.passwords.users.expire', 60);

        return (new MailMessage)
            ->subject('Restablecer contraseña - COTEL DECTlink')
            ->greeting('Hola')
            ->line('Recibimos una solicitud para restablecer la contraseña de tu cuenta en COTEL DECTlink.')
            ->action('Restablecer contraseña', $url)
            ->line("Este enlace vence en {$expire} minutos.")
            ->line('Si no solicitaste este cambio, puedes ignorar este mensaje.');
    }
}
