// Llamar al modelo de Producto
const Producto = require('../models/modelerProductos.js');
 
//Validacion de datos
const datosValidados = d => typeof d.nombre === 'string' && d.nombre.trim() !== ''
    && Number(d.precio) > 0 && Number.isInteger(Number(d.stock)) && Number(d.stock) >= 0
    && Number.isInteger(Number(d.categoria_id)) && Number(d.categoria_id) > 0;
// Validacion de id
const idValid = id => /^\d+$/.test(id) && Number(id) > 0;

//Saca del body solo los campos que usa un producto
const leerDatos = body => {
    const { nombre, precio, stock, categoria_id, imagen_url } = body || {};
    return {
        nombre: typeof nombre === 'string' ? nombre.trim() : nombre,
        precio, stock, categoria_id,
        imagen_url: typeof imagen_url === 'string' && imagen_url.trim() !== '' ? imagen_url.trim() : null
    };
};
 
async function listarProductos(req, res) {
    res.json(await Producto.listarProductos());
}
 
async function obtenerProductoPorId(req, res) {
    const id = req.params.id;
    if (!idValid(id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }
    const producto = await Producto.obtenerProductoPorId(id);
    if (!producto) {
        return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.status(200).json(producto);
}
 
async function crearProducto(req, res) {
    const datos = leerDatos(req.body);
    if (!datosValidados(datos)) {
        return res.status(400).json({ error: 'Datos inválidos' });
    }
    if (!(await Producto.categoriaExiste(datos.categoria_id))) {
        return res.status(400).json({ error: 'La categoría no existe' });
    }
    res.status(201).json(await Producto.crearProducto(datos));
}

async function actualizarProducto(req, res) {
    const id = req.params.id;
    const datos = leerDatos(req.body);
    if (!idValid(id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }
    if (!datosValidados(datos)) {
        return res.status(400).json({ error: 'Datos inválidos' });
    }
    if (!(await Producto.categoriaExiste(datos.categoria_id))) {
        return res.status(400).json({ error: 'La categoría no existe' });
    }
    const producto = await Producto.actualizarProducto(id, datos);
    if (!producto) {
        return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.status(200).json(producto);
}

async function eliminarProducto(req, res) {
    const id = req.params.id;
    if (!idValid(id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }
    const eliminados = await Producto.eliminarProducto(id);
    if (!eliminados) {
        return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.status(204).send();
}
module.exports = {
    listarProductos,
    obtenerProductoPorId,
    crearProducto,
    actualizarProducto,
    eliminarProducto
}
