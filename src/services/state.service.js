const states = new Map();

function setState(userId, state) {
  states.set(Number(userId), { updatedAt: new Date().toISOString(), ...state });
}

function getState(userId) {
  return states.get(Number(userId)) || null;
}

function patchState(userId, patch) {
  const current = getState(userId) || {};
  setState(userId, { ...current, ...patch });
  return getState(userId);
}

function clearState(userId) {
  states.delete(Number(userId));
}

module.exports = { setState, getState, patchState, clearState };
