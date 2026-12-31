import { handleHostedRequest } from "../worker/hosted";

async function fetchHandler(request: Request): Promise<Response> {
  return handleHostedRequest(request);
}

export function GET(request: Request) {
  return fetchHandler(request);
}

export function POST(request: Request) {
  return fetchHandler(request);
}

export function PUT(request: Request) {
  return fetchHandler(request);
}

export function PATCH(request: Request) {
  return fetchHandler(request);
}

export function DELETE(request: Request) {
  return fetchHandler(request);
}

export function HEAD(request: Request) {
  return fetchHandler(request);
}

export function OPTIONS(request: Request) {
  return fetchHandler(request);
}

export default {
  fetch: fetchHandler,
};
