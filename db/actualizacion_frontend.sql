-- Ejecutar UNA vez en la base de la tienda (no borra datos)

-- 1. Imagen de cada producto (una por producto)
CREATE TABLE IF NOT EXISTS imagenes (
    id          SERIAL PRIMARY KEY,
    producto_id INT NOT NULL UNIQUE REFERENCES productos(id),
    url         TEXT NOT NULL
);

-- 2. Codigo del QR y fecha de entrega en los pedidos
--    (gen_random_uuid viene incluido desde PostgreSQL 13)
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS codigo UUID NOT NULL UNIQUE DEFAULT gen_random_uuid();
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS entregado_en TIMESTAMP;

-- 3. Hacer administrador a un cliente ya registrado (cambia el correo)
-- UPDATE clientes SET rol = 'admin' WHERE email = 'admin@tienda.com';
