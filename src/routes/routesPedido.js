const { Router } = require('express');

//Llamamos al controlador de pedidos y a los middlewares
const control = require('../Controllers/ControllerPedido.js');
const verificarToken = require('../middlewares/verificarToken.js');
const soloAdmin = require('../middlewares/soloAdmin.js');

const routesPedido = Router();

//Rutas del administrador (van primero para que no las confunda con /:id)
routesPedido.get('/admin/todos', verificarToken, soloAdmin, control.listarTodos);
routesPedido.get('/verificar/:codigo', verificarToken, soloAdmin, control.verificarPedido);
routesPedido.patch('/verificar/:codigo/entregar', verificarToken, soloAdmin, control.entregarPedido);
routesPedido.patch('/:id/estado', verificarToken, soloAdmin, control.cambiarEstado);

//Rutas del cliente protegidas con token
routesPedido.post('/', verificarToken, control.crearPedido);
routesPedido.get('/', verificarToken, control.listarMisPedidos);
routesPedido.get('/:id', verificarToken, control.obtenerPedido);
routesPedido.get('/:id/qr', verificarToken, control.obtenerQr);

module.exports = routesPedido;
