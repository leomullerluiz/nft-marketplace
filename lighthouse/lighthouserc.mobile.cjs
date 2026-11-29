const { config } = require('./shared.cjs');

// Preset padrão do Lighthouse: Moto G Power, 4G lento, CPU 4x.
module.exports = config('mobile', { formFactor: 'mobile' });
