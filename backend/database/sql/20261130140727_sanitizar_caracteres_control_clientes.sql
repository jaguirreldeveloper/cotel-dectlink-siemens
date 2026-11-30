-- Sustituye el carácter de control 0x1F (unit separator) por Ñ en titulares.
-- Idempotente: no afecta a filas ya corregidas.
UPDATE clientes
   SET nombre_completo = replace(nombre_completo, chr(31), 'Ñ')
 WHERE nombre_completo LIKE '%' || chr(31) || '%';

UPDATE clientes
   SET direccion = replace(direccion, chr(31), 'Ñ')
 WHERE direccion LIKE '%' || chr(31) || '%';
