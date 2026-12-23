// @ts-ignore
export default global.matchMedia =
  global.matchMedia ||
  function (query) {
    return {
      matches: false,
      media: query,
      onchange: null,
      // legacy MediaQueryList API, still called by some dependencies
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      addListener: jest.fn(),
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    };
  };
