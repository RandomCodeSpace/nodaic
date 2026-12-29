import { Chart, ChartControls, useChartView } from '@nodaic/graph/charts';
import { Button, Popover, Stack } from '@nodaic/ui';

const days = Array.from({ length: 90 }, (_, at) =>
  new Date(Date.UTC(2026, 0, 1 + at)).toISOString().slice(0, 10),
);
const wave = (size: number, speed: number) =>
  days.map((_, at) => Math.round(size * (2 + Math.sin(at / speed) + Math.sin(at * 1.7) / 3)));

export default function Zoom() {
  const view = useChartView();
  return (
    <Stack>
      <Chart
        kind="line"
        title="Requests of each region"
        xTitle="Day"
        yTitle="Requests"
        categories={days}
        series={[
          { name: 'North', values: wave(1900, 6) },
          { name: 'South', values: wave(1200, 9) },
          { name: 'East', values: wave(600, 4) },
        ]}
        view={view}
      />
      <div>
        <Popover title="Zoom" trigger={<Button size="small">Zoom</Button>}>
          <ChartControls view={view} />
        </Popover>
      </div>
    </Stack>
  );
}
