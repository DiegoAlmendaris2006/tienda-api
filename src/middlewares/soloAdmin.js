//Middleware: deja pasar solo si el rol del token es admin
//Siempre va DESPUES de verificarToken (que llena req.usuario)
function soloAdmin(req, res, next) {
    if (!req.usuario || req.usuario.rol !== 'admin') {
        return res.status(403).json({ error: 'Solo el administrador puede hacer esto' });
    }
    next();
}

module.exports = soloAdmin;
