//Llamar un router de express
const { Router } = require('express');

//Llamamos al controlador de productos y a los middlewares
const control = require('../Controllers/ControllerProductos.js');
const verificarToken = require('../middlewares/verificarToken.js');
const soloAdmin = require('../middlewares/soloAdmin.js');

const routesProductos = Router();
 
//Rutas publicas
routesProductos.get('/', control.listarProductos);
routesProductos.get('/:id', control.obtenerProductoPorId);
//Rutas protegidas con token y solo para admin
routesProductos.post('/', verificarToken, soloAdmin, control.crearProducto);
routesProductos.put('/:id', verificarToken, soloAdmin, control.actualizarProducto);
routesProductos.delete('/:id', verificarToken, soloAdmin, control.eliminarProducto);

module.exports = routesProductos;
