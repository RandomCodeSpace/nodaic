import { renderToString } from 'react-dom/server';
import { centerView, makeScene } from './scene';
import { OwnGraph } from './own';
import { RfServerGraph } from './rf';
import { StaticGraph } from './static';

const scene = makeScene(50);
const view = centerView(scene, 1280, 720);
export const pages = {
  own: () => renderToString(<OwnGraph scene={scene} view={view} options={{ style: 'curve', edges: 'svg', minZoom: 0.02, maxZoom: 4, overviewZoom: 0.4, layer: false }} />),
  rf: () => renderToString(<RfServerGraph scene={scene} view={view} style="curve" />),
  static: () => renderToString(<StaticGraph scene={scene} style="metro" />),
};
