const pool = require('../config/db.js');

//Consulta base: producto + nombre de la categoria + url de la imagen
const SELECT_PRODUCTO = `SELECT p.id, p.nombre, p.precio, p.stock,
                p.categoria_id, c.nombre AS categoria, i.url AS imagen_url
         FROM productos p
         JOIN categorias c ON c.id = p.categoria_id
         LEFT JOIN imagenes i ON i.producto_id = p.id`;

async function listarProductos() {
    const r = await pool.query(`${SELECT_PRODUCTO}
         WHERE p.activo = true
         ORDER BY p.id`);
    return r.rows;
}

async function obtenerProductoPorId(id) {
    const r = await pool.query(`${SELECT_PRODUCTO}
         WHERE p.id = $1 AND p.activo = true`, [id]);
    return r.rows[0];
}

//Guardar o quitar la imagen de un producto (una imagen por producto)
async function guardarImagen(producto_id, imagen_url) {
    if (imagen_url) {
        await pool.query(
            `INSERT INTO imagenes (producto_id, url) VALUES ($1, $2)
             ON CONFLICT (producto_id) DO UPDATE SET url = EXCLUDED.url`,
            [producto_id, imagen_url]);
    } else {
        await pool.query('DELETE FROM imagenes WHERE producto_id = $1', [producto_id]);
    }
}

async function crearProducto({ nombre, precio, stock, categoria_id, imagen_url }){
    const r = await pool.query(
        `INSERT INTO productos (nombre, precio, stock, categoria_id)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [nombre, precio, stock, categoria_id]);
    const id = r.rows[0].id;
    await guardarImagen(id, imagen_url);
    return obtenerProductoPorId(id);
}

async function actualizarProducto(id, { nombre, precio, stock, categoria_id, imagen_url }){
    const r = await pool.query(
        `UPDATE productos
         SET nombre = $1, precio = $2, stock = $3, categoria_id = $4
         WHERE id = $5 AND activo = true RETURNING id`,
        [nombre, precio, stock, categoria_id, id]);
    if (!r.rows[0]) return null;
    await guardarImagen(id, imagen_url);
    return obtenerProductoPorId(id);
}

async function eliminarProducto(id){
    const r = await pool.query(
        `UPDATE productos SET activo = false
         WHERE id = $1 AND activo = true RETURNING *`, [id]);
    return r.rows[0];
}

//Comprobar que la categoria existe antes de crear o actualizar
async function categoriaExiste(categoria_id) {
    const r = await pool.query('SELECT id FROM categorias WHERE id = $1', [categoria_id]);
    return r.rowCount > 0;
}


module.exports = {
    listarProductos,
    obtenerProductoPorId,
    crearProducto,
    actualizarProducto,
    eliminarProducto,
    categoriaExiste
}
