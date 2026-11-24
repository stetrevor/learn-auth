import http from 'k6/http';
import { check, sleep } from 'k6';

const AUTHN_URL = __ENV.AUTHN_URL || 'https://authn-service.trevorops.dev';
const NOTES_URL = __ENV.NOTES_URL || 'https://note-service.trevorops.dev';

export const options = {
  stages: [
    { duration: '30s', target: 15 },  // Warm-up
    { duration: '1m', target: 50 },  // Crosses 65% CPU target on 100m requests
    { duration: '2m', target: 100 }, // Sustained peak to drive 1->3 & 2->3 HPA scale-out
    { duration: '1m', target: 0 },   // Ramp-down
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'],
    http_req_failed: ['rate<0.01'],
  },
  discardResponseBodies: true,
};

export function setup() {
  const loginRes = http.post(
    `${AUTHN_URL}/auth/demo`,
    JSON.stringify({}),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(loginRes, {
    'setup demo login 200': (r) => r.status === 200,
  });

  const accessToken =
    loginRes.headers['st-access-token'] || loginRes.headers['St-Access-Token'];

  if (!accessToken) {
    throw new Error(
      `No st-access-token header returned from ${AUTHN_URL}/auth/demo (status=${loginRes.status})`
    );
  }

  // Fetch notes once (overriding discardResponseBodies) to get a guaranteed valid note ID
  const listRes = http.get(`${NOTES_URL}/notes`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    responseType: 'text',
  });

  check(listRes, {
    'setup list notes 200': (r) => r.status === 200,
  });

  const body = JSON.parse(listRes.body);
  const noteId = body.notes && body.notes.length > 0 ? body.notes[0].id : 1;

  return { accessToken, noteId };
}

export default function (data) {
  // Exercises ForwardAuth -> authn-service (/auth/verify-session) -> note-service -> Cerbos
  const res = http.get(`${NOTES_URL}/notes/${data.noteId}`, {
    headers: {
      Authorization: `Bearer ${data.accessToken}`,
    },
  });

  check(res, {
    'get note 200': (r) => r.status === 200,
  });

  sleep(0.1);
}
