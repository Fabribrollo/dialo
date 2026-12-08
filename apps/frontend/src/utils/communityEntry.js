export function canOpenChannel(channel) {
  return Boolean(channel && !channel.bloqueado && channel.misPermisos?.includes('VER'));
}

function channelKey(userId, communityId) {
  return 'dialo:community-channel:' + userId + ':' + communityId;
}

export function chooseCommunityChannel(items, userId, communityId) {
  let previous;
  try {
    if (userId != null) previous = window.localStorage.getItem(channelKey(userId, communityId));
  } catch {
    // Private browsing can restrict storage.
  }
  const open = items.filter(canOpenChannel);
  return open.find((channel) => String(channel.id) === previous)
    ?? open.find((channel) => channel.tipo === 'TEXTO')
    ?? open[0];
}

export function rememberCommunityChannel(userId, communityId, channel) {
  if (userId == null || !canOpenChannel(channel)) return;
  try {
    window.localStorage.setItem(channelKey(userId, communityId), String(channel.id));
  } catch {
    // Navigation also works without storage.
  }
}
