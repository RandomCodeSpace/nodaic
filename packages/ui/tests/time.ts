/** The milliseconds that a piece of work needs on the processor. A different program on the same computer does not count. */
export function timeOf(work: () => void): number {
  const start = process.threadCpuUsage();
  work();
  const { user, system } = process.threadCpuUsage(start);
  return (user + system) / 1000;
}
