// Portfolio demo: stands in for the Firebase app module. No network, no real project.
export function initializeApp(config) { return { name: "demo", options: config || {} }; }
export function getApp() { return { name: "demo" }; }
