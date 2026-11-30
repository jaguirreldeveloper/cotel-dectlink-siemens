-- Espejo de backend/database/sql/20261130140727_sanitizar_caracteres_control_clientes.sql.

UPDATE public.clientes
   SET nombre_completo = replace(nombre_completo, chr(31), 'Ñ')
 WHERE nombre_completo LIKE '%' || chr(31) || '%';

UPDATE public.clientes
   SET direccion = replace(direccion, chr(31), 'Ñ')
 WHERE direccion LIKE '%' || chr(31) || '%';
