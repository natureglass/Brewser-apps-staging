/* main.js — boot sequence */
(function (root) {
  'use strict';
  const { ChessStore: Store, ChessInput: Input, ChessUI: UI } = root;
  Store.init(); Input.init(); UI.init(); UI.show('title');
  // Dev/test hook: ?screen=menu etc. Not used by the game itself.
  root.__royal = { UI, Store, Input };
})(self);
