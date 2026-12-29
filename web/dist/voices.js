// Each spectrum describes a repeating crank cycle. Odd partials carry irregular firing,
// while the brighter second layer follows induction, motor or turbine speed.
export const engines=[
  {order:2, partials:[.68,.26,1,.21,.5,.13,.35,.18,.2], overtone:2.03, tone:'triangle', cutoff:1800, air:.37},
  {order:3, partials:[1,.17,.05,.18,.04], overtone:3.01, tone:'sine', cutoff:3200, air:.12},
  {order:1.5, partials:[.66,1,.35,.47,.18,.32,.28,.06,.23,.13], overtone:3.98, tone:'sawtooth', cutoff:2550, air:.58},
  {order:2.4, partials:[1,.23,.55,.12,.09], overtone:1.51, tone:'sine', cutoff:1400, air:.21},
  {order:1, partials:[.42,1,.74,.54,.2,.48,.31,.13,.19,.1,.15], overtone:2.01, tone:'triangle', cutoff:1100, air:.73},
  {order:2.5, partials:[.81,.55,.15,.27,.09,.12,.06], overtone:2.49, tone:'sine', cutoff:2800, air:.47}
];

// Per car: low/high recordings, crossover colours, tyre pitch, jet pitch and shell.
const settings=[
  [['crank0','crank1','crank3','crank5'],7400,1, .86,'metal'],
  [['rotor'],9300,1.21,1.93,'composite'],
  [['turbo','rally'],8700,.84,1.22,'metal'],
  [['pulse'],6800,1.07,1.51,'composite'],
  [['diesel','mechanism'],5400,.68,.63,'chassis'],
  [['sport','rev'],8100,1.32,1.75,'metal']
];
engines.forEach((voice,i)=>{
  const [samples,redline,tire,jet,shell]=settings[i];
  Object.assign(voice,{samples,redline,tire,jet,shell,electric:i===1||i===3});
});
