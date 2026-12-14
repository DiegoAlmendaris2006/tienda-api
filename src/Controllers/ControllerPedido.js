//Llamar al modelo de Pedido
const Pedido = require('../models/modelPedido.js');
//Pool para abrir una transaccion al crear el pedido
const pool = require('../config/db.js');
//Libreria para generar la imagen del QR
const QRCode = require('qrcode');

//Validaciones
const enteroPositivo = n => Number.isInteger(Number(n)) && Number(n) > 0;
const idValido = id => /^\d+$/.test(id) && Number(id) > 0;
const codigoValido = c => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c);
const ESTADOS = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado'];

// POST /pedidos -> 201, 400
async function crearPedido(req, res) {
    const { items } = req.body || {};
    //items debe ser un arreglo no vacio
    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'items debe ser un arreglo con al menos un producto' });
    }
    //cada item necesita producto_id y cantidad mayores a 0
    const itemsValidos = items.every(i => i && enteroPositivo(i.producto_id) && enteroPositivo(i.cantidad));
    if (!itemsValidos) {
        return res.status(400).json({ error: 'Cada item necesita producto_id y cantidad mayores a 0' });
    }
    try {
        //comprobar que todos los productos existan ANTES de crear nada
        const ids = [...new Set(items.map(i => Number(i.producto_id)))];
        const existentes = await Pedido.productosExistentes(ids);
        const faltantes = ids.filter(id => !existentes.includes(id));
        if (faltantes.length > 0) {
            return res.status(400).json({ error: `Producto no existe: ${faltantes.join(', ')}` });
        }
        //el dueño del pedido sale del token, nunca del body
        //Transaccion: o se guarda todo (cabecera + detalle + stock) o nada
        const db = await pool.connect();
        try {
            await db.query('BEGIN');
            const pedido = await Pedido.crearPedido(req.usuario.id, db);
            for (const i of items) {
                const conStock = await Pedido.descontarStock(Number(i.producto_id), Number(i.cantidad), db);
                if (!conStock) {
                    await db.query('ROLLBACK');
                    return res.status(400).json({ error: `Stock insuficiente para el producto ${i.producto_id}` });
                }
                //el precio se copia de la tabla productos, nunca del body
                await Pedido.agregarDetalle(pedido.id, Number(i.producto_id), Number(i.cantidad), db);
            }
            const pedidoFinal = await Pedido.actualizarTotal(pedido.id, db);
            const detalle = await Pedido.obtenerDetalle(pedido.id, db);
            await db.query('COMMIT');
            res.status(201).json({ ...pedidoFinal, detalle });
        } catch (error) {
            await db.query('ROLLBACK');
            throw error;
        } finally {
            db.release();
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
}

// GET /pedidos -> 200 (solo los pedidos del cliente del token)
async function listarMisPedidos(req, res) {
    try {
        const pedidos = await Pedido.listarPedidosDeCliente(req.usuario.id);
        res.status(200).json(pedidos);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
}

// GET /pedidos/:id -> 200, 400, 404
async function obtenerPedido(req, res) {
    const { id } = req.params;
    if (!idValido(id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }
    try {
        //busca por id Y por cliente del token: si es de otro cliente, no lo encuentra
        const pedido = await Pedido.obtenerPedido(id, req.usuario.id);
        if (!pedido) {
            return res.status(404).json({ error: 'Pedido no encontrado' });
        }
        const detalle = await Pedido.obtenerDetalle(pedido.id);
        res.status(200).json({ ...pedido, detalle });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
}

// GET /pedidos/:id/qr -> 200, 400, 404 (solo el dueño del pedido)
async function obtenerQr(req, res) {
    const { id } = req.params;
    if (!idValido(id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }
    try {
        const pedido = await Pedido.obtenerPedido(id, req.usuario.id);
        if (!pedido) {
            return res.status(404).json({ error: 'Pedido no encontrado' });
        }
        //el QR guarda la URL para verificar el pedido con su codigo
        const contenido = `${req.protocol}://${req.get('host')}/pedidos/verificar/${pedido.codigo}`;
        const qr = await QRCode.toDataURL(contenido);
        res.status(200).json({ pedido_id: pedido.id, estado: pedido.estado, contenido, qr });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
}

// GET /pedidos/admin/todos -> 200 (solo admin)
async function listarTodos(req, res) {
    try {
        res.status(200).json(await Pedido.listarTodos());
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
}

// PATCH /pedidos/:id/estado -> 200, 400, 404 (solo admin)
async function cambiarEstado(req, res) {
    const { id } = req.params;
    const { estado } = req.body || {};
    if (!idValido(id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }
    if (!ESTADOS.includes(estado)) {
        return res.status(400).json({ error: `Estado inválido. Use: ${ESTADOS.join(', ')}` });
    }
    try {
        const pedido = await Pedido.cambiarEstado(id, estado);
        if (!pedido) {
            return res.status(404).json({ error: 'Pedido no encontrado' });
        }
        res.status(200).json(pedido);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
}

// GET /pedidos/verificar/:codigo -> 200, 400, 404 (solo admin)
async function verificarPedido(req, res) {
    const { codigo } = req.params;
    if (!codigoValido(codigo)) {
        return res.status(400).json({ error: 'Código inválido' });
    }
    try {
        const pedido = await Pedido.buscarPorCodigo(codigo);
        if (!pedido) {
            return res.status(404).json({ error: 'Pedido no encontrado' });
        }
        const detalle = await Pedido.obtenerDetalle(pedido.id);
        res.status(200).json({ ...pedido, detalle });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
}

// PATCH /pedidos/verificar/:codigo/entregar -> 200, 400, 404, 409 (solo admin)
async function entregarPedido(req, res) {
    const { codigo } = req.params;
    if (!codigoValido(codigo)) {
        return res.status(400).json({ error: 'Código inválido' });
    }
    try {
        const pedido = await Pedido.entregarPorCodigo(codigo);
        if (!pedido) {
            //no se actualizo: o no existe o ya estaba entregado/cancelado
            const existe = await Pedido.buscarPorCodigo(codigo);
            if (!existe) {
                return res.status(404).json({ error: 'Pedido no encontrado' });
            }
            return res.status(409).json({ error: `El pedido ya está ${existe.estado}` });
        }
        res.status(200).json({ mensaje: 'Pedido entregado', pedido });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
}

module.exports = {
    crearPedido,
    listarMisPedidos,
    obtenerPedido,
    obtenerQr,
    listarTodos,
    cambiarEstado,
    verificarPedido,
    entregarPedido
};