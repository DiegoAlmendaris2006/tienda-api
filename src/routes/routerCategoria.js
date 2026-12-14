const { Router } = require('express');

//Llamamos al controlador de categorias y al middleware
const control = require('../Controllers/ControllerCategoria.js');
const verificarToken = require('../middlewares/verificarToken.js');
const soloAdmin = require('../middlewares/soloAdmin.js');

const routesCategoria = Router();

//Rutas publicas
routesCategoria.get('/', control.listarCategorias);
routesCategoria.get('/:id', control.obtenerCategoriaPorId);
//Rutas protegidas con token y solo para admin
routesCategoria.post('/', verificarToken, soloAdmin, control.crearCategoria);
routesCategoria.put('/:id', verificarToken, soloAdmin, control.actualizarCategoria);
routesCategoria.delete('/:id', verificarToken, soloAdmin, control.eliminarCategoria);

module.exports = routesCategoria;