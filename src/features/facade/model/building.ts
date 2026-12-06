import type { Surface } from '../../../shared/document';
import { boxTrim, face } from '../lib/geometry';

const backdrop: Surface[] = [
  { id: 'wall', name: '主立面', kind: 'stone', corners: face(-7,-4.4,14,8.5,0), receives: true },
  ...boxTrim('wall',-7,-4.4,14,8.5,-1.65,0),
  { id: 'frieze', name: '门楣', kind: 'stone', corners: face(-6.96,-3.92,13.92,0.78,0.18), receives: true },
  { id: 'plinth', name: '基座', kind: 'trim', corners: face(-7.2,3.76,14.4,0.43,0.34), receives: false },
];

const windowCenters = [-5.1,-2.5,0.1,2.7,5.3];
const windows = windowCenters.flatMap((x,index): Surface[] => {
  const id = 'window-' + (index+1);
  return [
    { id: id+'-frame', name: '窗框', kind: 'trim', corners: face(x-.73,-2.58,1.56,2.26,.13), receives: false },
    { id, name: ['西侧高窗','左厅高窗','中厅高窗','右厅高窗','东侧高窗'][index], kind: 'glass', corners: face(x-.6,-2.45,1.3,2,.2), receives: true },
  ];
});

const columns = [-3.92,3.38].flatMap((x,index): Surface[] => {
  const id = 'column-'+(index+1);
  return [
    ...boxTrim(id,x,-3.11,.64,6.84,0,.95),
    { id, name: index?'右立柱':'左立柱', kind: 'column', corners: face(x,-3.11,.64,6.84,.95), receives:true },
  ];
});

export const facade: Surface[] = [
  ...backdrop, ...windows, ...columns,
  { id: 'door', name: '中庭门', kind: 'glass', corners: face(-1.17,.22,2.34,3.52,.12), receives:true },
  ...boxTrim('annex',4.35,1.04,1.2,2.86,.2,1.4,true),
  { id:'annex', name:'临时挡板', kind:'trim', corners:face(4.35,1.04,1.2,2.86,1.4), receives:false, movableBlock:true },
];

export function visibleStructure(blocker: boolean) {
  return facade.filter(surface => blocker || !surface.movableBlock);
}
