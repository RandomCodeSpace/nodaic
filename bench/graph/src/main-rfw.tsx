import './style.css';
import { params, setup } from './harness';
import { RfWindowGraph } from './rf-window';
const p = params();
setup(p, <RfWindowGraph scene={p.scene} view={p.view} style={p.style} minimap={p.minimap} overviewZoom={Number(p.get('lod', '0.4'))} group={Number(p.get('group', '0'))} />);
