import './style.css';
import { params, setup } from './harness';
import { OwnGraph } from './own';
const p = params();
setup(p, <OwnGraph scene={p.scene} view={p.view} minimap={p.minimap} options={{ style: p.style, edges: p.variant === 'own-canvas' ? 'canvas' : 'svg', minZoom: 0.02, maxZoom: 4, overviewZoom: Number(p.get('lod', '0.4')), layer: p.layer }} />);
