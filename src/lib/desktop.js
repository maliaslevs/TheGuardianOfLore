// True in the version people install on their own computer (see desktop/), where nothing is kept online.
export const onDesktop = import.meta.env?.VITE_DESKTOP === '1';
