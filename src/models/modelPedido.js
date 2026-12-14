//Importar el pool de conexion
const pool = require('../config/db.js');

//Crear la cabecera del pedido (el cliente sale del token)
async function crearPedido(cliente_id, db = pool) {
    const r = await db.query(
        'INSERT INTO pedidos (cliente_id) VALUES ($1) RETURNING *', [cliente_id]);
    return r.rows[0];
}

//Agregar una linea: copia el precio desde la tabla productos
async function agregarDetalle(pedido_id, producto_id, cantidad, db = pool) {
    const r = await db.query(
        `INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario, subtotal)
         SELECT $1, p.id, $3::int, p.precio, p.precio * $3::int
         FROM productos p
         WHERE p.id = $2 AND p.activo = true
         RETURNING *`,
        [pedido_id, producto_id, cantidad]);
    return r.rows[0];
}

//Calcular el total con la suma de los subtotales
async function actualizarTotal(pedido_id, db = pool) {
    const r = await db.query(
        `UPDATE pedidos
         SET total = (SELECT COALESCE(SUM(subtotal), 0) FROM detalle_pedido WHERE pedido_id = $1)
         WHERE id = $1 RETURNING *`,
        [pedido_id]);
    return r.rows[0];
}

//Listar solo los pedidos del cliente del token
async function listarPedidosDeCliente(cliente_id) {
    const r = await pool.query(
        'SELECT * FROM pedidos WHERE cliente_id = $1 ORDER BY id DESC', [cliente_id]);
    return r.rows;
}

//Obtener un pedido solo si pertenece al cliente
async function obtenerPedido(id, cliente_id) {
    const r = await pool.query(
        'SELECT * FROM pedidos WHERE id = $1 AND cliente_id = $2', [id, cliente_id]);
    return r.rows[0];
}

//Detalle del pedido con el nombre de cada producto
async function obtenerDetalle(pedido_id, db = pool) {
    const r = await db.query(
        `SELECT d.id, d.producto_id, p.nombre AS producto,
                d.cantidad, d.precio_unitario, d.subtotal
         FROM detalle_pedido d
         JOIN productos p ON p.id = d.producto_id
         WHERE d.pedido_id = $1
         ORDER BY d.id`,
        [pedido_id]);
    return r.rows;
}

//Descontar el stock (solo si alcanza). Si no alcanza no devuelve filas
async function descontarStock(producto_id, cantidad, db = pool) {
    const r = await db.query(
        `UPDATE productos SET stock = stock - $2::int
         WHERE id = $1 AND activo = true AND stock >= $2::int
         RETURNING id, nombre, stock`,
        [producto_id, cantidad]);
    return r.rows[0];
}

//Comprobar que los productos existen (antes de crear el pedido)
async function productosExistentes(ids) {
    const r = await pool.query(
        'SELECT id FROM productos WHERE id = ANY($1::int[]) AND activo = true', [ids]);
    return r.rows.map(p => p.id);
}

//----- Funciones del administrador -----

//Todos los pedidos con el nombre del cliente
async function listarTodos() {
    const r = await pool.query(
        `SELECT p.id, p.fecha, p.estado, p.total, p.entregado_en, c.nombre AS cliente
         FROM pedidos p
         JOIN clientes c ON c.id = p.cliente_id
         ORDER BY p.id DESC`);
    return r.rows;
}

//Cambiar el estado; si pasa a entregado se guarda la fecha de entrega
async function cambiarEstado(id, estado) {
    const r = await pool.query(
        `UPDATE pedidos
         SET estado = $1::varchar,
             entregado_en = CASE WHEN $1::varchar = 'entregado' THEN COALESCE(entregado_en, NOW()) ELSE NULL END
         WHERE id = $2
         RETURNING id, fecha, estado, total, entregado_en,
                   (SELECT nombre FROM clientes WHERE id = pedidos.cliente_id) AS cliente`,
        [estado, id]);
    return r.rows[0];
}

//Buscar un pedido por el codigo (UUID) que va dentro del QR
async function buscarPorCodigo(codigo) {
    const r = await pool.query(
        `SELECT p.id, p.fecha, p.estado, p.total, p.entregado_en, c.nombre AS cliente
         FROM pedidos p
         JOIN clientes c ON c.id = p.cliente_id
         WHERE p.codigo = $1`,
        [codigo]);
    return r.rows[0];
}

//Marcar como entregado (solo si todavia se puede entregar)
async function entregarPorCodigo(codigo) {
    const r = await pool.query(
        `UPDATE pedidos SET estado = 'entregado', entregado_en = NOW()
         WHERE codigo = $1 AND estado IN ('pendiente', 'pagado', 'enviado')
         RETURNING id, estado, total, entregado_en`,
        [codigo]);
    return r.rows[0];
}

module.exports = {
    listarTodos,
    cambiarEstado,
    buscarPorCodigo,
    entregarPorCodigo,
    crearPedido,
    agregarDetalle,
    actualizarTotal,
    listarPedidosDeCliente,
    obtenerPedido,
    obtenerDetalle,
    productosExistentes,
    descontarStock
};