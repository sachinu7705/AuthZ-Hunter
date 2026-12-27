export const isDesktopOffline = window.location.protocol === "file:";
export const isPrivateReporting = !isDesktopOffline && window.location.port === "5000";
