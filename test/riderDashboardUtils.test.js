import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNextRiderStops,
  isCompletedRiderStop,
  riderDashboardPollInterval,
  riderWorkspacePollInterval,
  shouldTrackRiderLocation,
} from '../src/lib/riderDashboardUtils.js';

test('next stops excludes terminal tasks and does not mutate route order', () => {
  const stops = [
    { stopNumber: 1, status: 'completed' },
    { stopNumber: 2, status: 'active' },
    { stopNumber: 3, status: 'pending' },
    { stopNumber: 4, status: 'failed' },
    { stopNumber: 5, status: 'pending' },
    { stopNumber: 6, status: 'pending' },
    { stopNumber: 7, status: 'pending' },
  ];

  assert.deepEqual(getNextRiderStops(stops).map((stop) => stop.stopNumber), [2, 3, 5]);
  assert.deepEqual(stops.map((stop) => stop.stopNumber), [1, 2, 3, 4, 5, 6, 7]);
});

test('completed stop label recognizes route-task completion', () => {
  assert.equal(isCompletedRiderStop('completed'), true);
  assert.equal(isCompletedRiderStop('delivered'), true);
  assert.equal(isCompletedRiderStop('failed'), false);
  assert.equal(isCompletedRiderStop('pending'), false);
});

test('location sharing runs only for an accepted or active route with stops', () => {
  assert.equal(shouldTrackRiderLocation({ routeStatus: 'pending', assignment: { status: 'pending' }, stopCount: 3 }), false);
  assert.equal(shouldTrackRiderLocation({ routeStatus: 'pending', assignment: { status: 'accepted' }, stopCount: 3 }), true);
  assert.equal(shouldTrackRiderLocation({ routeStatus: 'active', assignment: { status: 'accepted' }, stopCount: 3 }), true);
  assert.equal(shouldTrackRiderLocation({ routeStatus: 'paused', assignment: { status: 'accepted' }, stopCount: 3 }), false);
  assert.equal(shouldTrackRiderLocation({ routeStatus: 'active', assignment: { status: 'accepted' }, stopCount: 0 }), false);
});

test('dashboard polling is fast while pending and backs off after acceptance or completion', () => {
  assert.equal(riderDashboardPollInterval({ routeStatus: 'pending', assignment: { status: 'pending' } }), 7_000);
  assert.equal(riderDashboardPollInterval({ routeStatus: 'active', assignment: { status: 'accepted' } }), 20_000);
  assert.equal(riderDashboardPollInterval({ routeStatus: 'completed', assignment: { status: 'completed' } }), 60_000);
  assert.equal(riderDashboardPollInterval(null), 15_000);
});

test('route workspace refreshes less often than chat', () => {
  assert.equal(riderWorkspacePollInterval('stops'), 15_000);
  assert.equal(riderWorkspacePollInterval('chat'), 10_000);
});
