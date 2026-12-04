const rolesPorNivel = require('./rolesPorNivel');
const { ROLE_MI_GENTE } = require('../constants');

const ROLE_DEFINITIONS = [
  {
    key: 'mi-gente',
    defaultName: ROLE_MI_GENTE,
    color: '#2ecc71',
    description: 'Rol base que se asigna al aceptar las reglas',
    levelRole: false,
    permissions: [],
  },
  ...rolesPorNivel.map((r, i) => ({
    key: `nivel-${i + 1}`,
    defaultName: r.nombre,
    color: r.color,
    description: `Rol de nivel ${r.nivelMin}-${r.nivelMax === Infinity ? '∞' : r.nivelMax}`,
    levelRole: true,
    nivelMin: r.nivelMin,
    nivelMax: r.nivelMax,
    imagen: r.imagen,
    permissions: [],
  })),
];

function getRoleDefinition(key) {
  return ROLE_DEFINITIONS.find(d => d.key === key) || null;
}

function getAllKeys() {
  return ROLE_DEFINITIONS.map(d => d.key);
}

module.exports = { ROLE_DEFINITIONS, getRoleDefinition, getAllKeys };
