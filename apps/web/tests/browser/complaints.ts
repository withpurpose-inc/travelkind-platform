// Which of the things a browser objected to are held against a test.

// Chrome drops what it is loading when the machine's network changes, which it
// does whenever a container network comes or goes, another project's too. The app
// can't cause that, and Chrome has no switch to turn it off. A load that the app
// or its server got wrong is told of in other words.
const THE_MACHINES = /^Failed to load resource: net::ERR_NETWORK_CHANGED$/;

export const unexplained = (told: ReadonlyArray<string>, expected: ReadonlyArray<RegExp>) =>
  told.filter((each) => ![THE_MACHINES, ...expected].some((known) => known.test(each)));
