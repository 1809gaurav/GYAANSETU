export interface HealthStatus {
  status: "ok";
  uptime: number;
}

export function getHealth(): HealthStatus {
  return { status: "ok", uptime: process.uptime() };
}
