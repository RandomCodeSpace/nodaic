import './style.css';
import { params, setup } from './harness';
import { RfGraph, RfServerGraph } from './rf';
const p = params();
setup(p, p.variant === 'rf-svg' ? <RfServerGraph scene={p.scene} view={p.view} style={p.style} /> : <RfGraph scene={p.scene} view={p.view} style={p.style} minimap={p.minimap} onlyVisible={p.variant === 'rf-visible'} controlled={p.get('controlled', '0') === '1'} />);
