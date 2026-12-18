export const lightDevice = Boolean(
  navigator.connection?.saveData ||
  (navigator.deviceMemory ?? 8) <= 4 ||
  (navigator.hardwareConcurrency ?? 8) <= 4,
)
