import * as b from "../../vendor/three.module.min.js";
import { BoxGeometry as e3, Vector3 as Go, BufferGeometry as n3, BufferAttribute as a3 } from "../../vendor/three.module.min.js";
var Rc = { exports: {} }, Do = {};
/**
 * @license React
 * react-jsx-runtime.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var q2;
function l3() {
  if (q2) return Do;
  q2 = 1;
  var r = Symbol.for("react.transitional.element"), l = Symbol.for("react.fragment");
  function i(o, c, f) {
    var h = null;
    if (f !== void 0 && (h = "" + f), c.key !== void 0 && (h = "" + c.key), "key" in c) {
      f = {};
      for (var m in c)
        m !== "key" && (f[m] = c[m]);
    } else f = c;
    return c = f.ref, {
      $$typeof: r,
      type: o,
      key: h,
      ref: c !== void 0 ? c : null,
      props: f
    };
  }
  return Do.Fragment = l, Do.jsx = i, Do.jsxs = i, Do;
}
var H2;
function i3() {
  return H2 || (H2 = 1, Rc.exports = l3()), Rc.exports;
}
var z = i3(), _c = { exports: {} }, ko = {}, Dc = { exports: {} }, kc = {};
/**
 * @license React
 * scheduler.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var L2;
function o3() {
  return L2 || (L2 = 1, (function(r) {
    function l(B, Q) {
      var K = B.length;
      B.push(Q);
      t: for (; 0 < K; ) {
        var at = K - 1 >>> 1, it = B[at];
        if (0 < c(it, Q))
          B[at] = Q, B[K] = it, K = at;
        else break t;
      }
    }
    function i(B) {
      return B.length === 0 ? null : B[0];
    }
    function o(B) {
      if (B.length === 0) return null;
      var Q = B[0], K = B.pop();
      if (K !== Q) {
        B[0] = K;
        t: for (var at = 0, it = B.length, Et = it >>> 1; at < Et; ) {
          var ie = 2 * (at + 1) - 1, Yn = B[ie], C = ie + 1, X = B[C];
          if (0 > c(Yn, K))
            C < it && 0 > c(X, Yn) ? (B[at] = X, B[C] = K, at = C) : (B[at] = Yn, B[ie] = K, at = ie);
          else if (C < it && 0 > c(X, K))
            B[at] = X, B[C] = K, at = C;
          else break t;
        }
      }
      return Q;
    }
    function c(B, Q) {
      var K = B.sortIndex - Q.sortIndex;
      return K !== 0 ? K : B.id - Q.id;
    }
    if (r.unstable_now = void 0, typeof performance == "object" && typeof performance.now == "function") {
      var f = performance;
      r.unstable_now = function() {
        return f.now();
      };
    } else {
      var h = Date, m = h.now();
      r.unstable_now = function() {
        return h.now() - m;
      };
    }
    var g = [], x = [], y = 1, p = null, w = 3, A = !1, M = !1, E = !1, S = !1, O = typeof setTimeout == "function" ? setTimeout : null, U = typeof clearTimeout == "function" ? clearTimeout : null, J = typeof setImmediate < "u" ? setImmediate : null;
    function Z(B) {
      for (var Q = i(x); Q !== null; ) {
        if (Q.callback === null) o(x);
        else if (Q.startTime <= B)
          o(x), Q.sortIndex = Q.expirationTime, l(g, Q);
        else break;
        Q = i(x);
      }
    }
    function F(B) {
      if (E = !1, Z(B), !M)
        if (i(g) !== null)
          M = !0, $ || ($ = !0, k());
        else {
          var Q = i(x);
          Q !== null && tt(F, Q.startTime - B);
        }
    }
    var $ = !1, Y = -1, nt = 5, ut = -1;
    function wt() {
      return S ? !0 : !(r.unstable_now() - ut < nt);
    }
    function P() {
      if (S = !1, $) {
        var B = r.unstable_now();
        ut = B;
        var Q = !0;
        try {
          t: {
            M = !1, E && (E = !1, U(Y), Y = -1), A = !0;
            var K = w;
            try {
              e: {
                for (Z(B), p = i(g); p !== null && !(p.expirationTime > B && wt()); ) {
                  var at = p.callback;
                  if (typeof at == "function") {
                    p.callback = null, w = p.priorityLevel;
                    var it = at(
                      p.expirationTime <= B
                    );
                    if (B = r.unstable_now(), typeof it == "function") {
                      p.callback = it, Z(B), Q = !0;
                      break e;
                    }
                    p === i(g) && o(g), Z(B);
                  } else o(g);
                  p = i(g);
                }
                if (p !== null) Q = !0;
                else {
                  var Et = i(x);
                  Et !== null && tt(
                    F,
                    Et.startTime - B
                  ), Q = !1;
                }
              }
              break t;
            } finally {
              p = null, w = K, A = !1;
            }
            Q = void 0;
          }
        } finally {
          Q ? k() : $ = !1;
        }
      }
    }
    var k;
    if (typeof J == "function")
      k = function() {
        J(P);
      };
    else if (typeof MessageChannel < "u") {
      var V = new MessageChannel(), I = V.port2;
      V.port1.onmessage = P, k = function() {
        I.postMessage(null);
      };
    } else
      k = function() {
        O(P, 0);
      };
    function tt(B, Q) {
      Y = O(function() {
        B(r.unstable_now());
      }, Q);
    }
    r.unstable_IdlePriority = 5, r.unstable_ImmediatePriority = 1, r.unstable_LowPriority = 4, r.unstable_NormalPriority = 3, r.unstable_Profiling = null, r.unstable_UserBlockingPriority = 2, r.unstable_cancelCallback = function(B) {
      B.callback = null;
    }, r.unstable_forceFrameRate = function(B) {
      0 > B || 125 < B ? console.error(
        "forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"
      ) : nt = 0 < B ? Math.floor(1e3 / B) : 5;
    }, r.unstable_getCurrentPriorityLevel = function() {
      return w;
    }, r.unstable_next = function(B) {
      switch (w) {
        case 1:
        case 2:
        case 3:
          var Q = 3;
          break;
        default:
          Q = w;
      }
      var K = w;
      w = Q;
      try {
        return B();
      } finally {
        w = K;
      }
    }, r.unstable_requestPaint = function() {
      S = !0;
    }, r.unstable_runWithPriority = function(B, Q) {
      switch (B) {
        case 1:
        case 2:
        case 3:
        case 4:
        case 5:
          break;
        default:
          B = 3;
      }
      var K = w;
      w = B;
      try {
        return Q();
      } finally {
        w = K;
      }
    }, r.unstable_scheduleCallback = function(B, Q, K) {
      var at = r.unstable_now();
      switch (typeof K == "object" && K !== null ? (K = K.delay, K = typeof K == "number" && 0 < K ? at + K : at) : K = at, B) {
        case 1:
          var it = -1;
          break;
        case 2:
          it = 250;
          break;
        case 5:
          it = 1073741823;
          break;
        case 4:
          it = 1e4;
          break;
        default:
          it = 5e3;
      }
      return it = K + it, B = {
        id: y++,
        callback: Q,
        priorityLevel: B,
        startTime: K,
        expirationTime: it,
        sortIndex: -1
      }, K > at ? (B.sortIndex = K, l(x, B), i(g) === null && B === i(x) && (E ? (U(Y), Y = -1) : E = !0, tt(F, K - at))) : (B.sortIndex = it, l(g, B), M || A || (M = !0, $ || ($ = !0, k()))), B;
    }, r.unstable_shouldYield = wt, r.unstable_wrapCallback = function(B) {
      var Q = w;
      return function() {
        var K = w;
        w = Q;
        try {
          return B.apply(this, arguments);
        } finally {
          w = K;
        }
      };
    };
  })(kc)), kc;
}
var Y2;
function s3() {
  return Y2 || (Y2 = 1, Dc.exports = o3()), Dc.exports;
}
var Bc = { exports: {} }, mt = {};
/**
 * @license React
 * react.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var V2;
function r3() {
  if (V2) return mt;
  V2 = 1;
  var r = Symbol.for("react.transitional.element"), l = Symbol.for("react.portal"), i = Symbol.for("react.fragment"), o = Symbol.for("react.strict_mode"), c = Symbol.for("react.profiler"), f = Symbol.for("react.consumer"), h = Symbol.for("react.context"), m = Symbol.for("react.forward_ref"), g = Symbol.for("react.suspense"), x = Symbol.for("react.memo"), y = Symbol.for("react.lazy"), p = Symbol.for("react.activity"), w = Symbol.for("react.view_transition"), A = Symbol.iterator;
  function M(C) {
    return C === null || typeof C != "object" ? null : (C = A && C[A] || C["@@iterator"], typeof C == "function" ? C : null);
  }
  var E = {
    isMounted: function() {
      return !1;
    },
    enqueueForceUpdate: function() {
    },
    enqueueReplaceState: function() {
    },
    enqueueSetState: function() {
    }
  }, S = Object.assign, O = {};
  function U(C, X, ct) {
    this.props = C, this.context = X, this.refs = O, this.updater = ct || E;
  }
  U.prototype.isReactComponent = {}, U.prototype.setState = function(C, X) {
    if (typeof C != "object" && typeof C != "function" && C != null)
      throw Error(
        "takes an object of state variables to update or a function which returns an object of state variables."
      );
    this.updater.enqueueSetState(this, C, X, "setState");
  }, U.prototype.forceUpdate = function(C) {
    this.updater.enqueueForceUpdate(this, C, "forceUpdate");
  };
  function J() {
  }
  J.prototype = U.prototype;
  function Z(C, X, ct) {
    this.props = C, this.context = X, this.refs = O, this.updater = ct || E;
  }
  var F = Z.prototype = new J();
  F.constructor = Z, S(F, U.prototype), F.isPureReactComponent = !0;
  var $ = Array.isArray;
  function Y() {
  }
  var nt = { H: null, A: null, T: null, S: null }, ut = Object.prototype.hasOwnProperty;
  function wt(C, X, ct) {
    var ft = ct.ref;
    return {
      $$typeof: r,
      type: C,
      key: X,
      ref: ft !== void 0 ? ft : null,
      props: ct
    };
  }
  function P(C, X) {
    return wt(C.type, X, C.props);
  }
  function k(C) {
    return typeof C == "object" && C !== null && C.$$typeof === r;
  }
  function V(C) {
    var X = { "=": "=0", ":": "=2" };
    return "$" + C.replace(/[=:]/g, function(ct) {
      return X[ct];
    });
  }
  var I = /\/+/g;
  function tt(C, X) {
    return typeof C == "object" && C !== null && C.key != null ? V("" + C.key) : X.toString(36);
  }
  function B(C) {
    switch (C.status) {
      case "fulfilled":
        return C.value;
      case "rejected":
        throw C.reason;
      default:
        switch (typeof C.status == "string" ? C.then(Y, Y) : (C.status = "pending", C.then(
          function(X) {
            C.status === "pending" && (C.status = "fulfilled", C.value = X);
          },
          function(X) {
            C.status === "pending" && (C.status = "rejected", C.reason = X);
          }
        )), C.status) {
          case "fulfilled":
            return C.value;
          case "rejected":
            throw C.reason;
        }
    }
    throw C;
  }
  function Q(C, X, ct, ft, At) {
    var Nt = typeof C;
    (Nt === "undefined" || Nt === "boolean") && (C = null);
    var Ct = !1;
    if (C === null) Ct = !0;
    else
      switch (Nt) {
        case "bigint":
        case "string":
        case "number":
          Ct = !0;
          break;
        case "object":
          switch (C.$$typeof) {
            case r:
            case l:
              Ct = !0;
              break;
            case y:
              return Ct = C._init, Q(
                Ct(C._payload),
                X,
                ct,
                ft,
                At
              );
          }
      }
    if (Ct)
      return At = At(C), Ct = ft === "" ? "." + tt(C, 0) : ft, $(At) ? (ct = "", Ct != null && (ct = Ct.replace(I, "$&/") + "/"), Q(At, X, ct, "", function(oa) {
        return oa;
      })) : At != null && (k(At) && (At = P(
        At,
        ct + (At.key == null || C && C.key === At.key ? "" : ("" + At.key).replace(
          I,
          "$&/"
        ) + "/") + Ct
      )), X.push(At)), 1;
    Ct = 0;
    var ot = ft === "" ? "." : ft + ":";
    if ($(C))
      for (var dt = 0; dt < C.length; dt++)
        ft = C[dt], Nt = ot + tt(ft, dt), Ct += Q(
          ft,
          X,
          ct,
          Nt,
          At
        );
    else if (dt = M(C), typeof dt == "function")
      for (C = dt.call(C), dt = 0; !(ft = C.next()).done; )
        ft = ft.value, Nt = ot + tt(ft, dt++), Ct += Q(
          ft,
          X,
          ct,
          Nt,
          At
        );
    else if (Nt === "object") {
      if (typeof C.then == "function")
        return Q(
          B(C),
          X,
          ct,
          ft,
          At
        );
      throw X = String(C), Error(
        "Objects are not valid as a React child (found: " + (X === "[object Object]" ? "object with keys {" + Object.keys(C).join(", ") + "}" : X) + "). If you meant to render a collection of children, use an array instead."
      );
    }
    return Ct;
  }
  function K(C, X, ct) {
    if (C == null) return C;
    var ft = [], At = 0;
    return Q(C, ft, "", "", function(Nt) {
      return X.call(ct, Nt, At++);
    }), ft;
  }
  function at(C) {
    if (C._status === -1) {
      var X = C._result, ct = X();
      ct.then(
        function(ft) {
          (C._status === 0 || C._status === -1) && (C._status = 1, C._result = ft, ct.status === void 0 && (ct.status = "fulfilled", ct.value = ft));
        },
        function(ft) {
          (C._status === 0 || C._status === -1) && (C._status = 2, C._result = ft, ct.status === void 0 && (ct.status = "rejected", ct.reason = ft));
        }
      ), C._status === -1 && (C._status = 0, C._result = ct);
    }
    if (C._status === 1) return C._result.default;
    throw C._result;
  }
  var it = typeof reportError == "function" ? reportError : function(C) {
    if (typeof window == "object" && typeof window.ErrorEvent == "function") {
      var X = new window.ErrorEvent("error", {
        bubbles: !0,
        cancelable: !0,
        message: typeof C == "object" && C !== null && typeof C.message == "string" ? String(C.message) : String(C),
        error: C
      });
      if (!window.dispatchEvent(X)) return;
    } else if (typeof process == "object" && typeof process.emit == "function") {
      process.emit("uncaughtException", C);
      return;
    }
    console.error(C);
  };
  function Et(C) {
    var X = nt.T, ct = {};
    ct.types = X !== null ? X.types : null, nt.T = ct;
    try {
      var ft = C(), At = nt.S;
      At !== null && At(ct, ft), typeof ft == "object" && ft !== null && typeof ft.then == "function" && ft.then(Y, it);
    } catch (Nt) {
      it(Nt);
    } finally {
      X !== null && ct.types !== null && (X.types = ct.types), nt.T = X;
    }
  }
  function ie(C) {
    var X = nt.T;
    if (X !== null) {
      var ct = X.types;
      ct === null ? X.types = [C] : ct.indexOf(C) === -1 && ct.push(C);
    } else Et(ie.bind(null, C));
  }
  var Yn = {
    map: K,
    forEach: function(C, X, ct) {
      K(
        C,
        function() {
          X.apply(this, arguments);
        },
        ct
      );
    },
    count: function(C) {
      var X = 0;
      return K(C, function() {
        X++;
      }), X;
    },
    toArray: function(C) {
      return K(C, function(X) {
        return X;
      }) || [];
    },
    only: function(C) {
      if (!k(C))
        throw Error(
          "React.Children.only expected to receive a single React element child."
        );
      return C;
    }
  };
  return mt.Activity = p, mt.Children = Yn, mt.Component = U, mt.Fragment = i, mt.Profiler = c, mt.PureComponent = Z, mt.StrictMode = o, mt.Suspense = g, mt.ViewTransition = w, mt.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = nt, mt.__COMPILER_RUNTIME = {
    __proto__: null,
    c: function(C) {
      return nt.H.useMemoCache(C);
    }
  }, mt.addTransitionType = ie, mt.cache = function(C) {
    return function() {
      return C.apply(null, arguments);
    };
  }, mt.cacheSignal = function() {
    return null;
  }, mt.cloneElement = function(C, X, ct) {
    if (C == null)
      throw Error(
        "The argument must be a React element, but you passed " + C + "."
      );
    var ft = S({}, C.props), At = C.key;
    if (X != null)
      for (Nt in X.key !== void 0 && (At = "" + X.key), X)
        !ut.call(X, Nt) || Nt === "key" || Nt === "__self" || Nt === "__source" || Nt === "ref" && X.ref === void 0 || (ft[Nt] = X[Nt]);
    var Nt = arguments.length - 2;
    if (Nt === 1) ft.children = ct;
    else if (1 < Nt) {
      for (var Ct = Array(Nt), ot = 0; ot < Nt; ot++)
        Ct[ot] = arguments[ot + 2];
      ft.children = Ct;
    }
    return wt(C.type, At, ft);
  }, mt.createContext = function(C) {
    return C = {
      $$typeof: h,
      _currentValue: C,
      _currentValue2: C,
      _threadCount: 0,
      Provider: null,
      Consumer: null
    }, C.Provider = C, C.Consumer = {
      $$typeof: f,
      _context: C
    }, C;
  }, mt.createElement = function(C, X, ct) {
    var ft, At = {}, Nt = null;
    if (X != null)
      for (ft in X.key !== void 0 && (Nt = "" + X.key), X)
        ut.call(X, ft) && ft !== "key" && ft !== "__self" && ft !== "__source" && (At[ft] = X[ft]);
    var Ct = arguments.length - 2;
    if (Ct === 1) At.children = ct;
    else if (1 < Ct) {
      for (var ot = Array(Ct), dt = 0; dt < Ct; dt++)
        ot[dt] = arguments[dt + 2];
      At.children = ot;
    }
    if (C && C.defaultProps)
      for (ft in Ct = C.defaultProps, Ct)
        At[ft] === void 0 && (At[ft] = Ct[ft]);
    return wt(C, Nt, At);
  }, mt.createRef = function() {
    return { current: null };
  }, mt.forwardRef = function(C) {
    return { $$typeof: m, render: C };
  }, mt.isValidElement = k, mt.lazy = function(C) {
    return {
      $$typeof: y,
      _payload: { _status: -1, _result: C },
      _init: at
    };
  }, mt.memo = function(C, X) {
    return {
      $$typeof: x,
      type: C,
      compare: X === void 0 ? null : X
    };
  }, mt.startTransition = Et, mt.unstable_useCacheRefresh = function() {
    return nt.H.useCacheRefresh();
  }, mt.use = function(C) {
    return nt.H.use(C);
  }, mt.useActionState = function(C, X, ct) {
    return nt.H.useActionState(C, X, ct);
  }, mt.useCallback = function(C, X) {
    return nt.H.useCallback(C, X);
  }, mt.useContext = function(C) {
    return nt.H.useContext(C);
  }, mt.useDebugValue = function() {
  }, mt.useDeferredValue = function(C, X) {
    return nt.H.useDeferredValue(C, X);
  }, mt.useEffect = function(C, X) {
    return nt.H.useEffect(C, X);
  }, mt.useEffectEvent = function(C) {
    return nt.H.useEffectEvent(C);
  }, mt.useId = function() {
    return nt.H.useId();
  }, mt.useImperativeHandle = function(C, X, ct) {
    return nt.H.useImperativeHandle(C, X, ct);
  }, mt.useInsertionEffect = function(C, X) {
    return nt.H.useInsertionEffect(C, X);
  }, mt.useLayoutEffect = function(C, X) {
    return nt.H.useLayoutEffect(C, X);
  }, mt.useMemo = function(C, X) {
    return nt.H.useMemo(C, X);
  }, mt.useOptimistic = function(C, X) {
    return nt.H.useOptimistic(C, X);
  }, mt.useReducer = function(C, X, ct) {
    return nt.H.useReducer(C, X, ct);
  }, mt.useRef = function(C) {
    return nt.H.useRef(C);
  }, mt.useState = function(C) {
    return nt.H.useState(C);
  }, mt.useSyncExternalStore = function(C, X, ct) {
    return nt.H.useSyncExternalStore(
      C,
      X,
      ct
    );
  }, mt.useTransition = function() {
    return nt.H.useTransition();
  }, mt.version = "19.3.1", mt;
}
var X2;
function lf() {
  return X2 || (X2 = 1, Bc.exports = r3()), Bc.exports;
}
var jc = { exports: {} }, ze = {};
/**
 * @license React
 * react-dom.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var Z2;
function u3() {
  if (Z2) return ze;
  Z2 = 1;
  var r = lf();
  function l(y) {
    var p = "https://react.dev/errors/" + y;
    if (1 < arguments.length) {
      p += "?args[]=" + encodeURIComponent(arguments[1]);
      for (var w = 2; w < arguments.length; w++)
        p += "&args[]=" + encodeURIComponent(arguments[w]);
    }
    return "Minified React error #" + y + "; visit " + p + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
  }
  function i() {
  }
  var o = {
    d: {
      f: i,
      r: function() {
        throw Error(l(522));
      },
      D: i,
      C: i,
      L: i,
      m: i,
      X: i,
      S: i,
      M: i
    },
    p: 0,
    findDOMNode: null
  }, c = Symbol.for("react.portal"), f = Symbol.for("react.recoverable"), h = Symbol.for("react.optimistic_key");
  function m(y, p, w) {
    var A = 3 < arguments.length && arguments[3] !== void 0 ? arguments[3] : null;
    return {
      $$typeof: c,
      key: A == null ? null : A === h ? h : "" + A,
      children: y,
      containerInfo: p,
      implementation: w
    };
  }
  var g = r.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  function x(y, p) {
    if (y === "font") return "";
    if (typeof p == "string")
      return p === "use-credentials" ? p : "";
  }
  return ze.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = o, ze.browser = function(y) {
    return { $$typeof: f, _reason: y };
  }, ze.createPortal = function(y, p) {
    var w = 2 < arguments.length && arguments[2] !== void 0 ? arguments[2] : null;
    if (!p || p.nodeType !== 1 && p.nodeType !== 9 && p.nodeType !== 11)
      throw Error(l(299));
    return m(y, p, null, w);
  }, ze.flushSync = function(y) {
    var p = g.T, w = o.p;
    try {
      if (g.T = null, o.p = 2, y) return y();
    } finally {
      g.T = p, o.p = w, o.d.f();
    }
  }, ze.preconnect = function(y, p) {
    typeof y == "string" && (p ? (p = p.crossOrigin, p = typeof p == "string" ? p === "use-credentials" ? p : "" : void 0) : p = null, o.d.C(y, p));
  }, ze.prefetchDNS = function(y) {
    typeof y == "string" && o.d.D(y);
  }, ze.preinit = function(y, p) {
    if (typeof y == "string" && p && typeof p.as == "string") {
      var w = p.as, A = x(w, p.crossOrigin), M = typeof p.integrity == "string" ? p.integrity : void 0, E = typeof p.fetchPriority == "string" ? p.fetchPriority : void 0;
      w === "style" ? o.d.S(
        y,
        typeof p.precedence == "string" ? p.precedence : void 0,
        {
          crossOrigin: A,
          integrity: M,
          fetchPriority: E
        }
      ) : w === "script" && o.d.X(y, {
        crossOrigin: A,
        integrity: M,
        fetchPriority: E,
        nonce: typeof p.nonce == "string" ? p.nonce : void 0
      });
    }
  }, ze.preinitModule = function(y, p) {
    if (typeof y == "string")
      if (typeof p == "object" && p !== null) {
        if (p.as == null || p.as === "script") {
          var w = x(
            p.as,
            p.crossOrigin
          );
          o.d.M(y, {
            crossOrigin: w,
            integrity: typeof p.integrity == "string" ? p.integrity : void 0,
            nonce: typeof p.nonce == "string" ? p.nonce : void 0,
            fetchPriority: typeof p.fetchPriority == "string" ? p.fetchPriority : void 0
          });
        }
      } else p == null && o.d.M(y);
  }, ze.preload = function(y, p) {
    if (typeof y == "string" && typeof p == "object" && p !== null && typeof p.as == "string") {
      var w = p.as, A = x(w, p.crossOrigin);
      o.d.L(y, w, {
        crossOrigin: A,
        integrity: typeof p.integrity == "string" ? p.integrity : void 0,
        nonce: typeof p.nonce == "string" ? p.nonce : void 0,
        type: typeof p.type == "string" ? p.type : void 0,
        fetchPriority: typeof p.fetchPriority == "string" ? p.fetchPriority : void 0,
        referrerPolicy: typeof p.referrerPolicy == "string" ? p.referrerPolicy : void 0,
        imageSrcSet: typeof p.imageSrcSet == "string" ? p.imageSrcSet : void 0,
        imageSizes: typeof p.imageSizes == "string" ? p.imageSizes : void 0,
        media: typeof p.media == "string" ? p.media : void 0
      });
    }
  }, ze.preloadModule = function(y, p) {
    if (typeof y == "string")
      if (p) {
        var w = x(p.as, p.crossOrigin);
        o.d.m(y, {
          as: typeof p.as == "string" && p.as !== "script" ? p.as : void 0,
          crossOrigin: w,
          integrity: typeof p.integrity == "string" ? p.integrity : void 0,
          nonce: typeof p.nonce == "string" ? p.nonce : void 0,
          fetchPriority: typeof p.fetchPriority == "string" ? p.fetchPriority : void 0
        });
      } else o.d.m(y);
  }, ze.requestFormReset = function(y) {
    o.d.r(y);
  }, ze.unstable_batchedUpdates = function(y, p) {
    return y(p);
  }, ze.useFormState = function(y, p, w) {
    return g.H.useFormState(y, p, w);
  }, ze.useFormStatus = function() {
    return g.H.useHostTransitionStatus();
  }, ze.version = "19.3.1", ze;
}
var Q2;
function c3() {
  if (Q2) return jc.exports;
  Q2 = 1;
  function r() {
    if (!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > "u" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != "function"))
      try {
        __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(r);
      } catch (l) {
        console.error(l);
      }
  }
  return r(), jc.exports = u3(), jc.exports;
}
/**
 * @license React
 * react-dom-client.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
var K2;
function f3() {
  if (K2) return ko;
  K2 = 1;
  var r = s3(), l = lf(), i = c3();
  function o(t) {
    var e = "https://react.dev/errors/" + t;
    if (1 < arguments.length) {
      e += "?args[]=" + encodeURIComponent(arguments[1]);
      for (var n = 2; n < arguments.length; n++)
        e += "&args[]=" + encodeURIComponent(arguments[n]);
    }
    return "Minified React error #" + t + "; visit " + e + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
  }
  function c(t) {
    return !(!t || t.nodeType !== 1 && t.nodeType !== 9 && t.nodeType !== 11);
  }
  function f(t) {
    for (var e = t, n = e; n && !n.alternate; )
      e = n, (e.flags & 4098) !== 0 && (t = e.return), n = e.return;
    for (; e.return; ) e = e.return;
    return e.tag === 3 ? t : null;
  }
  function h(t) {
    if (t.tag === 13) {
      var e = t.memoizedState;
      if (e === null && (t = t.alternate, t !== null && (e = t.memoizedState)), e !== null) return e.dehydrated;
    }
    return null;
  }
  function m(t) {
    if (t.tag === 31) {
      var e = t.memoizedState;
      if (e === null && (t = t.alternate, t !== null && (e = t.memoizedState)), e !== null) return e.dehydrated;
    }
    return null;
  }
  function g(t) {
    if (f(t) !== t)
      throw Error(o(188));
  }
  function x(t) {
    var e = t.alternate;
    if (!e) {
      if (e = f(t), e === null) throw Error(o(188));
      return e !== t ? null : t;
    }
    for (var n = t, a = e; ; ) {
      var s = n.return;
      if (s === null) break;
      var u = s.alternate;
      if (u === null) {
        if (a = s.return, a !== null) {
          n = a;
          continue;
        }
        break;
      }
      if (s.child === u.child) {
        for (u = s.child; u; ) {
          if (u === n) return g(s), t;
          if (u === a) return g(s), e;
          u = u.sibling;
        }
        throw Error(o(188));
      }
      if (n.return !== a.return) n = s, a = u;
      else {
        for (var d = !1, v = s.child; v; ) {
          if (v === n) {
            d = !0, n = s, a = u;
            break;
          }
          if (v === a) {
            d = !0, a = s, n = u;
            break;
          }
          v = v.sibling;
        }
        if (!d) {
          for (v = u.child; v; ) {
            if (v === n) {
              d = !0, n = u, a = s;
              break;
            }
            if (v === a) {
              d = !0, a = u, n = s;
              break;
            }
            v = v.sibling;
          }
          if (!d) throw Error(o(189));
        }
      }
      if (n.alternate !== a) throw Error(o(190));
    }
    if (n.tag !== 3) throw Error(o(188));
    return n.stateNode.current === n ? t : e;
  }
  function y(t) {
    var e = t.tag;
    if (e === 5 || e === 26 || e === 27 || e === 6) return t;
    for (t = t.child; t !== null; ) {
      if (e = y(t), e !== null) return e;
      t = t.sibling;
    }
    return null;
  }
  function p(t, e, n, a, s, u) {
    for (; t !== null; ) {
      if ((t.tag === 5 || t.tag === 27 || t.tag === 6) && n(t, a, s, u) || (t.tag !== 22 || t.memoizedState === null) && (e || t.tag !== 5 && t.tag !== 27) && p(
        t.child,
        e,
        n,
        a,
        s,
        u
      ))
        return !0;
      t = t.sibling;
    }
    return !1;
  }
  function w(t) {
    for (t = t.return; t !== null; ) {
      if (t.tag === 3 || t.tag === 5 || t.tag === 27) return t;
      t = t.return;
    }
    return null;
  }
  function A(t) {
    var e = !1;
    for (t = t.return; t !== null && (t.tag === 4 && (e = !0), !(t.tag === 3 || t.tag === 5 || t.tag === 27)); )
      t = t.return;
    return e;
  }
  function M(t) {
    var e = [null, null], n = w(t);
    return n === null || E(
      e,
      t,
      n.child,
      { foundSelf: !1 }
    ), e;
  }
  function E(t, e, n, a) {
    for (; n !== null; ) {
      if (n === e) a.foundSelf = !0;
      else if (n.tag === 5 || n.tag === 27 || n.tag === 6) {
        if (a.foundSelf) return t[1] = n, !0;
        t[0] = n;
      } else if ((n.tag !== 22 || n.memoizedState === null) && E(
        t,
        e,
        n.child,
        a
      ))
        return !0;
      n = n.sibling;
    }
    return !1;
  }
  function S(t) {
    switch (t.tag) {
      case 5:
      case 27:
      case 6:
        return t.stateNode;
      case 3:
        return t.stateNode.containerInfo;
      default:
        throw Error(o(559));
    }
  }
  var O = null, U = null;
  function J(t, e, n) {
    return t === n ? !0 : t === e ? (O = t, !0) : !1;
  }
  function Z(t, e, n) {
    return t === n ? (U = t, !1) : t === e ? (U !== null && (O = t), !0) : !1;
  }
  function F(t) {
    if (t === null) return null;
    do
      t = t === null ? null : t.return;
    while (t && t.tag !== 5 && t.tag !== 27 && t.tag !== 3);
    return t || null;
  }
  function $(t, e, n) {
    for (var a = 0, s = t; s; s = n(s)) a++;
    s = 0;
    for (var u = e; u; u = n(u)) s++;
    for (; 0 < a - s; ) t = n(t), a--;
    for (; 0 < s - a; ) e = n(e), s--;
    for (; a--; ) {
      if (t === e || e !== null && t === e.alternate)
        return t;
      t = n(t), e = n(e);
    }
    return null;
  }
  var Y = Object.assign, nt = Symbol.for("react.element"), ut = Symbol.for("react.transitional.element"), wt = Symbol.for("react.portal"), P = Symbol.for("react.fragment"), k = Symbol.for("react.strict_mode"), V = Symbol.for("react.profiler"), I = Symbol.for("react.consumer"), tt = Symbol.for("react.context"), B = Symbol.for("react.forward_ref"), Q = Symbol.for("react.suspense"), K = Symbol.for("react.suspense_list"), at = Symbol.for("react.memo"), it = Symbol.for("react.lazy"), Et = Symbol.for("react.activity"), ie = Symbol.for("react.legacy_hidden"), Yn = Symbol.for("react.memo_cache_sentinel"), C = Symbol.for("react.view_transition"), X = Symbol.for("react.recoverable"), ct = Symbol.iterator;
  function ft(t) {
    return t === null || typeof t != "object" ? null : (t = ct && t[ct] || t["@@iterator"], typeof t == "function" ? t : null);
  }
  var At = Symbol.for("react.client.reference");
  function Nt(t) {
    if (t == null) return null;
    if (typeof t == "function")
      return t.$$typeof === At ? null : t.displayName || t.name || null;
    if (typeof t == "string") return t;
    switch (t) {
      case P:
        return "Fragment";
      case V:
        return "Profiler";
      case k:
        return "StrictMode";
      case Q:
        return "Suspense";
      case K:
        return "SuspenseList";
      case Et:
        return "Activity";
      case C:
        return "ViewTransition";
    }
    if (typeof t == "object")
      switch (t.$$typeof) {
        case wt:
          return "Portal";
        case tt:
          return t.displayName || "Context";
        case I:
          return (t._context.displayName || "Context") + ".Consumer";
        case B:
          var e = t.render;
          return t = t.displayName, t || (t = e.displayName || e.name || "", t = t !== "" ? "ForwardRef(" + t + ")" : "ForwardRef"), t;
        case at:
          return e = t.displayName || null, e !== null ? e : Nt(t.type) || "Memo";
        case it:
          e = t._payload, t = t._init;
          try {
            return Nt(t(e));
          } catch {
          }
      }
    return null;
  }
  var Ct = Array.isArray, ot = l.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, dt = i.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, oa = {
    pending: !1,
    data: null,
    method: null,
    action: null
  }, Ir = [], Ul = -1;
  function Vn(t) {
    return { current: t };
  }
  function Me(t) {
    0 > Ul || (t.current = Ir[Ul], Ir[Ul] = null, Ul--);
  }
  function Zt(t, e) {
    Ul++, Ir[Ul] = t.current, t.current = e;
  }
  var Xn = Vn(null), Gi = Vn(null), Na = Vn(null), ts = Vn(null);
  function es(t, e) {
    switch (Zt(Na, e), Zt(Gi, t), Zt(Xn, null), e.nodeType) {
      case 9:
      case 11:
        t = (t = e.documentElement) && (t = t.namespaceURI) ? J1(t) : 0;
        break;
      default:
        if (t = e.tagName, e = e.namespaceURI)
          e = J1(e), t = F1(e, t);
        else
          switch (t) {
            case "svg":
              t = 1;
              break;
            case "math":
              t = 2;
              break;
            default:
              t = 0;
          }
    }
    Me(Xn), Zt(Xn, t);
  }
  function Gl() {
    Me(Xn), Me(Gi), Me(Na);
  }
  function Wr(t) {
    var e = t.memoizedState;
    e !== null && (Ei._currentValue = e.memoizedState, Zt(ts, t)), e = Xn.current;
    var n = F1(e, t.type);
    e !== n && (Zt(Gi, t), Zt(Xn, n));
  }
  function ns(t) {
    Gi.current === t && (Me(Xn), Me(Gi)), ts.current === t && (Me(ts), Ei._currentValue = oa);
  }
  var $r, gf;
  function za(t) {
    if ($r === void 0)
      try {
        throw Error();
      } catch (n) {
        var e = n.stack.trim().match(/\n( *(at )?)/);
        $r = e && e[1] || "", gf = -1 < n.stack.indexOf(`
    at`) ? " (<anonymous>)" : -1 < n.stack.indexOf("@") ? "@unknown:0:0" : "";
      }
    return `
` + $r + t + gf;
  }
  var Pr = !1;
  function tu(t, e) {
    if (!t || Pr) return "";
    Pr = !0;
    var n = Error.prepareStackTrace;
    Error.prepareStackTrace = void 0;
    try {
      var a = {
        DetermineComponentFrameRoot: function() {
          try {
            if (e) {
              var L = function() {
                throw Error();
              };
              if (Object.defineProperty(L.prototype, "props", {
                set: function() {
                  throw Error();
                }
              }), typeof Reflect == "object" && Reflect.construct) {
                try {
                  Reflect.construct(L, []);
                } catch (W) {
                  var R = W;
                }
                Reflect.construct(t, [], L);
              } else {
                try {
                  L.call();
                } catch (W) {
                  R = W;
                }
                L = !1;
                try {
                  var G = Object.getOwnPropertyDescriptor(
                    t.prototype,
                    "props"
                  );
                  Object.defineProperty(t.prototype, "props", {
                    configurable: !0,
                    set: function() {
                      throw Error();
                    }
                  }), L = !0, new t();
                } finally {
                  L && (G !== void 0 ? Object.defineProperty(t.prototype, "props", G) : delete t.prototype.props);
                }
              }
            } else {
              try {
                throw Error();
              } catch (W) {
                R = W;
              }
              (L = t()) && typeof L.catch == "function" && L.catch(function() {
              });
            }
          } catch (W) {
            if (W && R && typeof W.stack == "string")
              return [W.stack, R.stack];
          }
          return [null, null];
        }
      };
      a.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
      var s = Object.getOwnPropertyDescriptor(
        a.DetermineComponentFrameRoot,
        "name"
      );
      s && s.configurable && Object.defineProperty(
        a.DetermineComponentFrameRoot,
        "name",
        { value: "DetermineComponentFrameRoot" }
      );
      var u = a.DetermineComponentFrameRoot(), d = u[0], v = u[1];
      if (d && v) {
        var T = d.split(`
`), D = v.split(`
`);
        for (s = a = 0; a < T.length && !T[a].includes("DetermineComponentFrameRoot"); )
          a++;
        for (; s < D.length && !D[s].includes(
          "DetermineComponentFrameRoot"
        ); )
          s++;
        if (a === T.length || s === D.length)
          for (a = T.length - 1, s = D.length - 1; 1 <= a && 0 <= s && T[a] !== D[s]; )
            s--;
        for (; 1 <= a && 0 <= s; a--, s--)
          if (T[a] !== D[s]) {
            if (a !== 1 || s !== 1)
              do
                if (a--, s--, 0 > s || T[a] !== D[s]) {
                  var q = `
` + T[a].replace(" at new ", " at ");
                  return t.displayName && q.includes("<anonymous>") && (q = q.replace("<anonymous>", t.displayName)), q;
                }
              while (1 <= a && 0 <= s);
            break;
          }
      }
    } finally {
      Pr = !1, Error.prepareStackTrace = n;
    }
    return (n = t ? t.displayName || t.name : "") ? za(n) : "";
  }
  function ig(t, e) {
    switch (t.tag) {
      case 26:
      case 27:
      case 5:
        return za(t.type);
      case 16:
        return za("Lazy");
      case 13:
        return t.child !== e && e !== null ? za("Suspense Fallback") : za("Suspense");
      case 19:
        return za("SuspenseList");
      case 0:
      case 15:
        return tu(t.type, !1);
      case 11:
        return tu(t.type.render, !1);
      case 1:
        return tu(t.type, !0);
      case 31:
        return za("Activity");
      case 30:
        return za("ViewTransition");
      default:
        return "";
    }
  }
  function pf(t) {
    try {
      var e = "", n = null;
      do
        e += ig(t, n), n = t, t = t.return;
      while (t);
      return e;
    } catch (a) {
      return `
Error generating stack: ` + a.message + `
` + a.stack;
    }
  }
  var eu = Object.prototype.hasOwnProperty, nu = r.unstable_scheduleCallback, au = r.unstable_cancelCallback, og = r.unstable_shouldYield, sg = r.unstable_requestPaint, We = r.unstable_now, rg = r.unstable_getCurrentPriorityLevel, yf = r.unstable_ImmediatePriority, vf = r.unstable_UserBlockingPriority, as = r.unstable_NormalPriority, ug = r.unstable_LowPriority, xf = r.unstable_IdlePriority, cg = r.log, fg = r.unstable_setDisableYieldValue, qi = null, $e = null;
  function Ca(t) {
    if (typeof cg == "function" && fg(t), $e && typeof $e.setStrictMode == "function")
      try {
        $e.setStrictMode(qi, t);
      } catch {
      }
  }
  var Pe = Math.clz32 ? Math.clz32 : mg, hg = Math.log, dg = Math.LN2;
  function mg(t) {
    return t >>>= 0, t === 0 ? 32 : 31 - (hg(t) / dg | 0) | 0;
  }
  var ls = 256, is = 262144, os = 4194304;
  function rl(t) {
    var e = t & 42;
    if (e !== 0) return e;
    switch (t & -t) {
      case 1:
        return 1;
      case 2:
        return 2;
      case 4:
        return 4;
      case 8:
        return 8;
      case 16:
        return 16;
      case 32:
        return 32;
      case 64:
        return 64;
      case 128:
        return 128;
      case 256:
      case 512:
      case 1024:
      case 2048:
      case 4096:
      case 8192:
      case 16384:
      case 32768:
      case 65536:
      case 131072:
        return t & -t;
      case 262144:
      case 524288:
      case 1048576:
      case 2097152:
        return t & 3932160;
      case 4194304:
      case 8388608:
      case 16777216:
      case 33554432:
        return t & 62914560;
      case 67108864:
        return 67108864;
      case 134217728:
        return 134217728;
      case 268435456:
        return 268435456;
      case 536870912:
        return 536870912;
      case 1073741824:
        return 0;
      default:
        return t;
    }
  }
  function ss(t, e, n) {
    var a = t.pendingLanes;
    if (a === 0) return 0;
    var s = 0, u = t.suspendedLanes, d = t.pingedLanes;
    t = t.warmLanes;
    var v = a & 134217727;
    return v !== 0 ? (a = v & ~u, a !== 0 ? s = rl(a) : (d &= v, d !== 0 ? s = rl(d) : n || (n = v & ~t, n !== 0 && (s = rl(n))))) : (v = a & ~u, v !== 0 ? s = rl(v) : d !== 0 ? s = rl(d) : n || (n = a & ~t, n !== 0 && (s = rl(n)))), s === 0 ? 0 : e !== 0 && e !== s && (e & u) === 0 && (u = s & -s, n = e & -e, u >= n || u === 32 && (n & 4194048) !== 0) ? e : s;
  }
  function Hi(t, e) {
    return (t.pendingLanes & ~(t.suspendedLanes & ~t.pingedLanes) & e) === 0;
  }
  function bf(t, e) {
    (e & 8) !== 0 && (e |= e & 32);
    var n = t.entangledLanes;
    if (n !== 0)
      for (t = t.entanglements, n &= e; 0 < n; ) {
        var a = 31 - Pe(n), s = 1 << a;
        e |= t[a], n &= ~s;
      }
    return e;
  }
  function gg(t, e) {
    switch (t) {
      case 1:
      case 2:
      case 4:
      case 8:
      case 64:
        return e + 250;
      case 16:
      case 32:
      case 128:
      case 256:
      case 512:
      case 1024:
      case 2048:
      case 4096:
      case 8192:
      case 16384:
      case 32768:
      case 65536:
      case 131072:
      case 262144:
      case 524288:
      case 1048576:
      case 2097152:
        return e + 5e3;
      case 4194304:
      case 8388608:
      case 16777216:
      case 33554432:
        return -1;
      case 67108864:
      case 134217728:
      case 268435456:
      case 536870912:
      case 1073741824:
        return -1;
      default:
        return -1;
    }
  }
  function wf() {
    var t = os;
    return os <<= 1, (os & 62914560) === 0 && (os = 4194304), t;
  }
  function lu(t) {
    for (var e = [], n = 0; 31 > n; n++) e.push(t);
    return e;
  }
  function Li(t, e) {
    t.pendingLanes |= e, e !== 268435456 && (t.suspendedLanes = 0, t.pingedLanes = 0, t.warmLanes = 0);
  }
  function pg(t, e, n, a, s, u) {
    var d = t.pendingLanes;
    t.pendingLanes = n, t.suspendedLanes = 0, t.pingedLanes = 0, t.warmLanes = 0, t.expiredLanes &= n, t.entangledLanes &= n, t.errorRecoveryDisabledLanes &= n, t.shellSuspendCounter = 0;
    var v = t.entanglements, T = t.expirationTimes, D = t.hiddenUpdates;
    for (n = d & ~n; 0 < n; ) {
      var q = 31 - Pe(n), L = 1 << q;
      v[q] = 0, T[q] = -1;
      var R = D[q];
      if (R !== null)
        for (D[q] = null, q = 0; q < R.length; q++) {
          var G = R[q];
          G !== null && (G.lane &= -536870913);
        }
      n &= ~L;
    }
    a !== 0 && Mf(t, a, 0), u !== 0 && s === 0 && t.tag !== 0 && (t.suspendedLanes |= u & ~(d & ~e));
  }
  function Mf(t, e, n) {
    t.pendingLanes |= e, t.suspendedLanes &= ~e;
    var a = 31 - Pe(e);
    t.entangledLanes |= e, t.entanglements[a] = t.entanglements[a] | 1073741824 | n & 261930;
  }
  function Sf(t, e) {
    var n = t.entangledLanes |= e;
    for (t = t.entanglements; n; ) {
      var a = 31 - Pe(n), s = 1 << a;
      s & e | t[a] & e && (t[a] |= e), n &= ~s;
    }
  }
  function Tf(t, e) {
    var n = e & -e;
    return n = (n & 42) !== 0 ? 1 : iu(n), (n & (t.suspendedLanes | e)) !== 0 ? 0 : n;
  }
  function iu(t) {
    switch (t) {
      case 2:
        t = 1;
        break;
      case 8:
        t = 4;
        break;
      case 32:
        t = 16;
        break;
      case 256:
      case 512:
      case 1024:
      case 2048:
      case 4096:
      case 8192:
      case 16384:
      case 32768:
      case 65536:
      case 131072:
      case 262144:
      case 524288:
      case 1048576:
      case 2097152:
      case 4194304:
      case 8388608:
      case 16777216:
      case 33554432:
        t = 128;
        break;
      case 268435456:
        t = 134217728;
        break;
      default:
        t = 0;
    }
    return t;
  }
  function ou(t) {
    return t &= -t, 2 < t ? 8 < t ? (t & 134217727) !== 0 ? 32 : 268435456 : 8 : 2;
  }
  function Ef() {
    var t = dt.p;
    return t !== 0 ? t : (t = window.event, t === void 0 ? 32 : _2(t.type));
  }
  function Af(t, e) {
    var n = dt.p;
    try {
      return dt.p = t, e();
    } finally {
      dt.p = n;
    }
  }
  var sa = Math.random().toString(36).slice(2), Se = "__reactFiber$" + sa, Le = "__reactProps$" + sa, ql = "__reactContainer$" + sa, Of = "__reactEvents$" + sa, yg = "__reactListeners$" + sa, vg = "__reactHandles$" + sa, Nf = "__reactResources$" + sa, Yi = "__reactMarker$" + sa, rs = "__reactLoad$" + sa;
  function us(t) {
    delete t[Se], delete t[Le], delete t[yg], delete t[vg];
  }
  function ul(t) {
    var e;
    if (e = t[Se]) return e;
    for (var n = t.parentNode; n; ) {
      if (e = n[ql] || n[Se]) {
        if (n = e.alternate, e.child !== null || n !== null && n.child !== null)
          for (t = h2(t); t !== null; ) {
            if (n = t[Se]) return n;
            t = h2(t);
          }
        return e;
      }
      t = n, n = t.parentNode;
    }
    return null;
  }
  function Hl(t) {
    if (t = t[Se] || t[ql]) {
      var e = t.tag;
      if (e === 5 || e === 6 || e === 13 || e === 31 || e === 26 || e === 27 || e === 3)
        return t;
    }
    return null;
  }
  function Vi(t) {
    var e = t.tag;
    if (e === 5 || e === 26 || e === 27 || e === 6) return t.stateNode;
    throw Error(o(33));
  }
  function Ll(t) {
    var e = t[Nf];
    return e || (e = t[Nf] = { hoistableStyles: /* @__PURE__ */ new Map(), hoistableScripts: /* @__PURE__ */ new Map() }), e;
  }
  function ve(t) {
    t[Yi] = !0;
  }
  function zf(t) {
    t[rs] = void 0;
  }
  var Cf = /* @__PURE__ */ new Set(), Rf = {};
  function cl(t, e) {
    Yl(t, e), Yl(t + "Capture", e);
  }
  function Yl(t, e) {
    for (Rf[t] = e, t = 0; t < e.length; t++)
      Cf.add(e[t]);
  }
  var xg = RegExp(
    "^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$"
  ), _f = {}, Df = {};
  function bg(t) {
    return eu.call(Df, t) ? !0 : eu.call(_f, t) ? !1 : xg.test(t) ? Df[t] = !0 : (_f[t] = !0, !1);
  }
  var zt = !1;
  function kf() {
    var t = zt;
    return zt = !1, t;
  }
  function cs(t, e, n) {
    if (bg(e))
      if (n === null) t.removeAttribute(e);
      else {
        switch (typeof n) {
          case "undefined":
          case "function":
          case "symbol":
            t.removeAttribute(e);
            return;
          case "boolean":
            var a = e.toLowerCase().slice(0, 5);
            if (a !== "data-" && a !== "aria-") {
              t.removeAttribute(e);
              return;
            }
        }
        t.setAttribute(e, n);
      }
  }
  function fs(t, e, n) {
    if (n === null) t.removeAttribute(e);
    else {
      switch (typeof n) {
        case "undefined":
        case "function":
        case "symbol":
        case "boolean":
          t.removeAttribute(e);
          return;
      }
      t.setAttribute(e, n);
    }
  }
  function ra(t, e, n, a) {
    if (a === null) t.removeAttribute(n);
    else {
      switch (typeof a) {
        case "undefined":
        case "function":
        case "symbol":
        case "boolean":
          t.removeAttribute(n);
          return;
      }
      t.setAttributeNS(e, n, a);
    }
  }
  function tn(t) {
    switch (typeof t) {
      case "bigint":
      case "boolean":
      case "number":
      case "string":
      case "undefined":
        return t;
      case "object":
        return t;
      default:
        return "";
    }
  }
  function Bf(t) {
    var e = t.type;
    return (t = t.nodeName) && t.toLowerCase() === "input" && (e === "checkbox" || e === "radio");
  }
  function wg(t, e, n) {
    var a = Object.getOwnPropertyDescriptor(
      t.constructor.prototype,
      e
    );
    if (!t.hasOwnProperty(e) && typeof a < "u" && typeof a.get == "function" && typeof a.set == "function") {
      var s = a.get, u = a.set;
      return Object.defineProperty(t, e, {
        configurable: !0,
        get: function() {
          return s.call(this);
        },
        set: function(d) {
          n = "" + d, u.call(this, d);
        }
      }), Object.defineProperty(t, e, {
        enumerable: a.enumerable
      }), {
        getValue: function() {
          return n;
        },
        setValue: function(d) {
          n = "" + d;
        },
        stopTracking: function() {
          t._valueTracker = null, delete t[e];
        }
      };
    }
  }
  function su(t) {
    if (!t._valueTracker) {
      var e = Bf(t) ? "checked" : "value";
      t._valueTracker = wg(
        t,
        e,
        "" + t[e]
      );
    }
  }
  function jf(t) {
    if (!t) return !1;
    var e = t._valueTracker;
    if (!e) return !0;
    var n = e.getValue(), a = "";
    return t && (a = Bf(t) ? t.checked ? "true" : "false" : t.value), t = a, t !== n ? (e.setValue(t), !0) : !1;
  }
  var Mg = /[\n"\\]/g;
  function dn(t) {
    return t.replace(
      Mg,
      function(e) {
        return "\\" + e.charCodeAt(0).toString(16) + " ";
      }
    );
  }
  function ru(t, e, n, a, s, u, d, v) {
    t.name = "", d != null && typeof d != "function" && typeof d != "symbol" && typeof d != "boolean" ? t.type = d : t.removeAttribute("type"), e != null ? d === "number" ? (e === 0 && t.value === "" || t.value != e) && (t.value = "" + tn(e)) : t.value !== "" + tn(e) && (t.value = "" + tn(e)) : d !== "submit" && d !== "reset" || t.removeAttribute("value"), e != null ? d === "number" && t.value == e ? uu(t, tn(t.value)) : uu(t, tn(e)) : n != null ? uu(t, tn(n)) : a != null && t.removeAttribute("value"), s == null && u != null && (t.defaultChecked = !!u), s != null && (t.checked = s && typeof s != "function" && typeof s != "symbol"), v != null && typeof v != "function" && typeof v != "symbol" && typeof v != "boolean" ? t.name = "" + tn(v) : t.removeAttribute("name");
  }
  function Uf(t, e, n, a, s, u, d, v) {
    if (u != null && typeof u != "function" && typeof u != "symbol" && typeof u != "boolean" && (t.type = u), e != null || n != null) {
      if (!(u !== "submit" && u !== "reset" || e != null)) {
        su(t);
        return;
      }
      n = n != null ? "" + tn(n) : "", e = e != null ? "" + tn(e) : n, v || e === t.value || (t.value = e), t.defaultValue = e;
    }
    a = a ?? s, a = typeof a != "function" && typeof a != "symbol" && !!a, t.checked = v ? t.checked : !!a, t.defaultChecked = !!a, d != null && typeof d != "function" && typeof d != "symbol" && typeof d != "boolean" && (t.name = d), su(t);
  }
  function uu(t, e) {
    t.defaultValue !== "" + e && (t.defaultValue = "" + e);
  }
  function Vl(t, e, n, a) {
    if (t = t.options, e) {
      e = {};
      for (var s = 0; s < n.length; s++)
        e["$" + n[s]] = !0;
      for (n = 0; n < t.length; n++)
        s = e.hasOwnProperty("$" + t[n].value), t[n].selected !== s && (t[n].selected = s), s && a && (t[n].defaultSelected = !0);
    } else {
      for (n = "" + tn(n), e = null, s = 0; s < t.length; s++) {
        if (t[s].value === n) {
          t[s].selected = !0, a && (t[s].defaultSelected = !0);
          return;
        }
        e !== null || t[s].disabled || (e = t[s]);
      }
      e !== null && (e.selected = !0);
    }
  }
  function Gf(t, e, n) {
    if (e != null && (e = "" + tn(e), e !== t.value && (t.value = e), n == null)) {
      t.defaultValue !== e && (t.defaultValue = e);
      return;
    }
    t.defaultValue = n != null ? "" + tn(n) : "";
  }
  function qf(t, e, n, a) {
    if (e == null) {
      if (a != null) {
        if (n != null) throw Error(o(92));
        if (Ct(a)) {
          if (1 < a.length) throw Error(o(93));
          a = a[0];
        }
        n = a;
      }
      n == null && (n = ""), e = n;
    }
    n = tn(e), t.defaultValue = n, a = t.textContent, a === n && a !== "" && a !== null && (t.value = a), su(t);
  }
  function Xl(t, e) {
    if (e) {
      var n = t.firstChild;
      if (n && n === t.lastChild && n.nodeType === 3) {
        n.nodeValue = e;
        return;
      }
    }
    t.textContent = e;
  }
  var Sg = new Set(
    "animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(
      " "
    )
  );
  function Hf(t, e, n) {
    var a = e.indexOf("--") === 0;
    n == null || typeof n == "boolean" || n === "" ? a ? t.setProperty(e, "") : e === "float" ? t.cssFloat = "" : t[e] = "" : a ? t.setProperty(e, n) : typeof n != "number" || n === 0 || Sg.has(e) ? e === "float" ? t.cssFloat = n : t[e] = ("" + n).trim() : t[e] = n + "px";
  }
  function Lf(t, e, n) {
    if (e != null && typeof e != "object")
      throw Error(o(62));
    if (t = t.style, n != null) {
      for (var a in n)
        !n.hasOwnProperty(a) || e != null && e.hasOwnProperty(a) || (a.indexOf("--") === 0 ? t.setProperty(a, "") : a === "float" ? t.cssFloat = "" : t[a] = "", zt = !0);
      for (var s in e)
        a = e[s], e.hasOwnProperty(s) && n[s] !== a && (Hf(t, s, a), zt = !0);
    } else
      for (var u in e)
        e.hasOwnProperty(u) && Hf(t, u, e[u]);
  }
  function cu(t) {
    if (t.indexOf("-") === -1) return !1;
    switch (t) {
      case "annotation-xml":
      case "color-profile":
      case "font-face":
      case "font-face-src":
      case "font-face-uri":
      case "font-face-format":
      case "font-face-name":
      case "missing-glyph":
        return !1;
      default:
        return !0;
    }
  }
  var Tg = /* @__PURE__ */ new Map([
    ["acceptCharset", "accept-charset"],
    ["htmlFor", "for"],
    ["httpEquiv", "http-equiv"],
    ["crossOrigin", "crossorigin"],
    ["accentHeight", "accent-height"],
    ["alignmentBaseline", "alignment-baseline"],
    ["arabicForm", "arabic-form"],
    ["baselineShift", "baseline-shift"],
    ["capHeight", "cap-height"],
    ["clipPath", "clip-path"],
    ["clipRule", "clip-rule"],
    ["colorInterpolation", "color-interpolation"],
    ["colorInterpolationFilters", "color-interpolation-filters"],
    ["colorProfile", "color-profile"],
    ["colorRendering", "color-rendering"],
    ["dominantBaseline", "dominant-baseline"],
    ["enableBackground", "enable-background"],
    ["fillOpacity", "fill-opacity"],
    ["fillRule", "fill-rule"],
    ["floodColor", "flood-color"],
    ["floodOpacity", "flood-opacity"],
    ["fontFamily", "font-family"],
    ["fontSize", "font-size"],
    ["fontSizeAdjust", "font-size-adjust"],
    ["fontStretch", "font-stretch"],
    ["fontStyle", "font-style"],
    ["fontVariant", "font-variant"],
    ["fontWeight", "font-weight"],
    ["glyphName", "glyph-name"],
    ["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
    ["glyphOrientationVertical", "glyph-orientation-vertical"],
    ["horizAdvX", "horiz-adv-x"],
    ["horizOriginX", "horiz-origin-x"],
    ["imageRendering", "image-rendering"],
    ["letterSpacing", "letter-spacing"],
    ["lightingColor", "lighting-color"],
    ["markerEnd", "marker-end"],
    ["markerMid", "marker-mid"],
    ["markerStart", "marker-start"],
    ["maskType", "mask-type"],
    ["overlinePosition", "overline-position"],
    ["overlineThickness", "overline-thickness"],
    ["paintOrder", "paint-order"],
    ["panose-1", "panose-1"],
    ["pointerEvents", "pointer-events"],
    ["renderingIntent", "rendering-intent"],
    ["shapeRendering", "shape-rendering"],
    ["stopColor", "stop-color"],
    ["stopOpacity", "stop-opacity"],
    ["strikethroughPosition", "strikethrough-position"],
    ["strikethroughThickness", "strikethrough-thickness"],
    ["strokeDasharray", "stroke-dasharray"],
    ["strokeDashoffset", "stroke-dashoffset"],
    ["strokeLinecap", "stroke-linecap"],
    ["strokeLinejoin", "stroke-linejoin"],
    ["strokeMiterlimit", "stroke-miterlimit"],
    ["strokeOpacity", "stroke-opacity"],
    ["strokeWidth", "stroke-width"],
    ["textAnchor", "text-anchor"],
    ["textDecoration", "text-decoration"],
    ["textRendering", "text-rendering"],
    ["transformOrigin", "transform-origin"],
    ["underlinePosition", "underline-position"],
    ["underlineThickness", "underline-thickness"],
    ["unicodeBidi", "unicode-bidi"],
    ["unicodeRange", "unicode-range"],
    ["unitsPerEm", "units-per-em"],
    ["vAlphabetic", "v-alphabetic"],
    ["vHanging", "v-hanging"],
    ["vIdeographic", "v-ideographic"],
    ["vMathematical", "v-mathematical"],
    ["vectorEffect", "vector-effect"],
    ["vertAdvY", "vert-adv-y"],
    ["vertOriginX", "vert-origin-x"],
    ["vertOriginY", "vert-origin-y"],
    ["wordSpacing", "word-spacing"],
    ["writingMode", "writing-mode"],
    ["xmlnsXlink", "xmlns:xlink"],
    ["xHeight", "x-height"]
  ]), Eg = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
  function hs(t) {
    return Eg.test("" + t) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : t;
  }
  function Zn() {
  }
  var fu = null;
  function hu(t) {
    return t = t.target || t.srcElement || window, t.correspondingUseElement && (t = t.correspondingUseElement), t.nodeType === 3 ? t.parentNode : t;
  }
  var Zl = null, Ql = null;
  function Yf(t) {
    var e = Hl(t);
    if (e && (t = e.stateNode)) {
      var n = t[Le] || null;
      t: switch (t = e.stateNode, e.type) {
        case "input":
          if (ru(
            t,
            n.value,
            n.defaultValue,
            n.defaultValue,
            n.checked,
            n.defaultChecked,
            n.type,
            n.name
          ), e = n.name, n.type === "radio" && e != null) {
            for (n = t; n.parentNode; ) n = n.parentNode;
            for (n = n.querySelectorAll(
              'input[name="' + dn(
                "" + e
              ) + '"][type="radio"]'
            ), e = 0; e < n.length; e++) {
              var a = n[e];
              if (a !== t && a.form === t.form) {
                var s = a[Le] || null;
                if (!s) throw Error(o(90));
                ru(
                  a,
                  s.value,
                  s.defaultValue,
                  s.defaultValue,
                  s.checked,
                  s.defaultChecked,
                  s.type,
                  s.name
                );
              }
            }
            for (e = 0; e < n.length; e++)
              a = n[e], a.form === t.form && jf(a);
          }
          break t;
        case "textarea":
          Gf(t, n.value, n.defaultValue);
          break t;
        case "select":
          e = n.value, e != null && Vl(t, !!n.multiple, e, !1);
      }
    }
  }
  var du = !1;
  function Vf(t, e, n) {
    if (du) return t(e, n);
    du = !0;
    try {
      var a = t(e);
      return a;
    } finally {
      if (du = !1, (Zl !== null || Ql !== null) && (hr(), Zl && (e = Zl, t = Ql, Ql = Zl = null, Yf(e), t)))
        for (e = 0; e < t.length; e++) Yf(t[e]);
    }
  }
  function Xi(t, e) {
    var n = t.stateNode;
    if (n === null) return null;
    var a = n[Le] || null;
    if (a === null) return null;
    n = a[e];
    t: switch (e) {
      case "onClick":
      case "onClickCapture":
      case "onDoubleClick":
      case "onDoubleClickCapture":
      case "onMouseDown":
      case "onMouseDownCapture":
      case "onMouseMove":
      case "onMouseMoveCapture":
      case "onMouseUp":
      case "onMouseUpCapture":
      case "onMouseEnter":
        (a = !a.disabled) || (t = t.type, a = !(t === "button" || t === "input" || t === "select" || t === "textarea")), t = !a;
        break t;
      default:
        t = !1;
    }
    if (t) return null;
    if (n && typeof n != "function")
      throw Error(
        o(231, e, typeof n)
      );
    return n;
  }
  var ua = !(typeof window > "u" || typeof window.document > "u" || typeof window.document.createElement > "u"), mu = !1;
  if (ua)
    try {
      var Zi = {};
      Object.defineProperty(Zi, "passive", {
        get: function() {
          mu = !0;
        }
      }), window.addEventListener("test", Zi, Zi), window.removeEventListener("test", Zi, Zi);
    } catch {
      mu = !1;
    }
  var Ra = null, gu = null, ds = null;
  function Xf() {
    if (ds) return ds;
    var t, e = gu, n = e.length, a, s = "value" in Ra ? Ra.value : Ra.textContent, u = s.length;
    for (t = 0; t < n && e[t] === s[t]; t++) ;
    var d = n - t;
    for (a = 1; a <= d && e[n - a] === s[u - a]; a++) ;
    return ds = s.slice(t, 1 < a ? 1 - a : void 0);
  }
  function ms(t) {
    var e = t.keyCode;
    return "charCode" in t ? (t = t.charCode, t === 0 && e === 13 && (t = 13)) : t = e, t === 10 && (t = 13), 32 <= t || t === 13 ? t : 0;
  }
  function gs() {
    return !0;
  }
  function Zf() {
    return !1;
  }
  function Be(t) {
    function e(n, a, s, u, d) {
      this._reactName = n, this._targetInst = s, this.type = a, this.nativeEvent = u, this.target = d, this.currentTarget = null;
      for (var v in t)
        t.hasOwnProperty(v) && (n = t[v], this[v] = n ? n(u) : u[v]);
      return this.isDefaultPrevented = (u.defaultPrevented != null ? u.defaultPrevented : u.returnValue === !1) ? gs : Zf, this.isPropagationStopped = Zf, this;
    }
    return Y(e.prototype, {
      preventDefault: function() {
        this.defaultPrevented = !0;
        var n = this.nativeEvent;
        n && (n.preventDefault ? n.preventDefault() : typeof n.returnValue != "unknown" && (n.returnValue = !1), this.isDefaultPrevented = gs);
      },
      stopPropagation: function() {
        var n = this.nativeEvent;
        n && (n.stopPropagation ? n.stopPropagation() : typeof n.cancelBubble != "unknown" && (n.cancelBubble = !0), this.isPropagationStopped = gs);
      },
      persist: function() {
      },
      isPersistent: gs
    }), e;
  }
  var _a = {
    eventPhase: 0,
    bubbles: 0,
    cancelable: 0,
    timeStamp: function(t) {
      return t.timeStamp || Date.now();
    },
    defaultPrevented: 0,
    isTrusted: 0
  }, ps = Be(_a), Qi = Y({}, _a, { view: 0, detail: 0 }), Ag = Be(Qi), pu, yu, Ki, ys = Y({}, Qi, {
    screenX: 0,
    screenY: 0,
    clientX: 0,
    clientY: 0,
    pageX: 0,
    pageY: 0,
    ctrlKey: 0,
    shiftKey: 0,
    altKey: 0,
    metaKey: 0,
    getModifierState: xu,
    button: 0,
    buttons: 0,
    relatedTarget: function(t) {
      return t.relatedTarget === void 0 ? t.fromElement === t.srcElement ? t.toElement : t.fromElement : t.relatedTarget;
    },
    movementX: function(t) {
      return "movementX" in t ? t.movementX : (t !== Ki && (Ki && t.type === "mousemove" ? (pu = t.screenX - Ki.screenX, yu = t.screenY - Ki.screenY) : yu = pu = 0, Ki = t), pu);
    },
    movementY: function(t) {
      return "movementY" in t ? t.movementY : yu;
    }
  }), Qf = Be(ys), Og = Y({}, ys, { dataTransfer: 0 }), Ng = Be(Og), zg = Y({}, Qi, { relatedTarget: 0 }), vu = Be(zg), Cg = Y({}, _a, {
    animationName: 0,
    elapsedTime: 0,
    pseudoElement: 0
  }), Rg = Be(Cg), _g = Y({}, _a, {
    clipboardData: function(t) {
      return "clipboardData" in t ? t.clipboardData : window.clipboardData;
    }
  }), Dg = Be(_g), kg = Y({}, _a, { data: 0 }), Kf = Be(kg), Bg = {
    Esc: "Escape",
    Spacebar: " ",
    Left: "ArrowLeft",
    Up: "ArrowUp",
    Right: "ArrowRight",
    Down: "ArrowDown",
    Del: "Delete",
    Win: "OS",
    Menu: "ContextMenu",
    Apps: "ContextMenu",
    Scroll: "ScrollLock",
    MozPrintableKey: "Unidentified"
  }, jg = {
    8: "Backspace",
    9: "Tab",
    12: "Clear",
    13: "Enter",
    16: "Shift",
    17: "Control",
    18: "Alt",
    19: "Pause",
    20: "CapsLock",
    27: "Escape",
    32: " ",
    33: "PageUp",
    34: "PageDown",
    35: "End",
    36: "Home",
    37: "ArrowLeft",
    38: "ArrowUp",
    39: "ArrowRight",
    40: "ArrowDown",
    45: "Insert",
    46: "Delete",
    112: "F1",
    113: "F2",
    114: "F3",
    115: "F4",
    116: "F5",
    117: "F6",
    118: "F7",
    119: "F8",
    120: "F9",
    121: "F10",
    122: "F11",
    123: "F12",
    144: "NumLock",
    145: "ScrollLock",
    224: "Meta"
  }, Ug = {
    Alt: "altKey",
    Control: "ctrlKey",
    Meta: "metaKey",
    Shift: "shiftKey"
  };
  function Gg(t) {
    var e = this.nativeEvent;
    return e.getModifierState ? e.getModifierState(t) : (t = Ug[t]) ? !!e[t] : !1;
  }
  function xu() {
    return Gg;
  }
  var qg = Y({}, Qi, {
    key: function(t) {
      if (t.key) {
        var e = Bg[t.key] || t.key;
        if (e !== "Unidentified") return e;
      }
      return t.type === "keypress" ? (t = ms(t), t === 13 ? "Enter" : String.fromCharCode(t)) : t.type === "keydown" || t.type === "keyup" ? jg[t.keyCode] || "Unidentified" : "";
    },
    code: 0,
    location: 0,
    ctrlKey: 0,
    shiftKey: 0,
    altKey: 0,
    metaKey: 0,
    repeat: 0,
    locale: 0,
    getModifierState: xu,
    charCode: function(t) {
      return t.type === "keypress" ? ms(t) : 0;
    },
    keyCode: function(t) {
      return t.type === "keydown" || t.type === "keyup" ? t.keyCode : 0;
    },
    which: function(t) {
      return t.type === "keypress" ? ms(t) : t.type === "keydown" || t.type === "keyup" ? t.keyCode : 0;
    }
  }), Hg = Be(qg), Lg = Y({}, ys, {
    pointerId: 0,
    width: 0,
    height: 0,
    pressure: 0,
    tangentialPressure: 0,
    tiltX: 0,
    tiltY: 0,
    twist: 0,
    pointerType: 0,
    isPrimary: 0
  }), Jf = Be(Lg), Yg = Y({}, _a, { submitter: 0 }), Vg = Be(Yg), Xg = Y({}, Qi, {
    touches: 0,
    targetTouches: 0,
    changedTouches: 0,
    altKey: 0,
    metaKey: 0,
    ctrlKey: 0,
    shiftKey: 0,
    getModifierState: xu
  }), Zg = Be(Xg), Qg = Y({}, _a, {
    propertyName: 0,
    elapsedTime: 0,
    pseudoElement: 0
  }), Kg = Be(Qg), Jg = Y({}, ys, {
    deltaX: function(t) {
      return "deltaX" in t ? t.deltaX : "wheelDeltaX" in t ? -t.wheelDeltaX : 0;
    },
    deltaY: function(t) {
      return "deltaY" in t ? t.deltaY : "wheelDeltaY" in t ? -t.wheelDeltaY : "wheelDelta" in t ? -t.wheelDelta : 0;
    },
    deltaZ: 0,
    deltaMode: 0
  }), Fg = Be(Jg), Ig = Y({}, _a, {
    newState: 0,
    oldState: 0,
    source: 0
  }), Wg = Be(Ig), $g = [9, 13, 27, 32], bu = ua && "CompositionEvent" in window, Ji = null;
  ua && "documentMode" in document && (Ji = document.documentMode);
  var Pg = ua && "TextEvent" in window && !Ji, Ff = ua && (!bu || Ji && 8 < Ji && 11 >= Ji), If = " ", Wf = !1;
  function $f(t, e) {
    switch (t) {
      case "keyup":
        return $g.indexOf(e.keyCode) !== -1;
      case "keydown":
        return e.keyCode !== 229;
      case "keypress":
      case "mousedown":
      case "focusout":
        return !0;
      default:
        return !1;
    }
  }
  function Pf(t) {
    return t = t.detail, typeof t == "object" && "data" in t ? t.data : null;
  }
  var Kl = !1;
  function tp(t, e) {
    switch (t) {
      case "compositionend":
        return Pf(e);
      case "keypress":
        return e.which !== 32 ? null : (Wf = !0, If);
      case "textInput":
        return t = e.data, t === If && Wf ? null : t;
      default:
        return null;
    }
  }
  function ep(t, e) {
    if (Kl)
      return t === "compositionend" || !bu && $f(t, e) ? (t = Xf(), ds = gu = Ra = null, Kl = !1, t) : null;
    switch (t) {
      case "paste":
        return null;
      case "keypress":
        if (!(e.ctrlKey || e.altKey || e.metaKey) || e.ctrlKey && e.altKey) {
          if (e.char && 1 < e.char.length)
            return e.char;
          if (e.which) return String.fromCharCode(e.which);
        }
        return null;
      case "compositionend":
        return Ff && e.locale !== "ko" ? null : e.data;
      default:
        return null;
    }
  }
  var np = {
    color: !0,
    date: !0,
    datetime: !0,
    "datetime-local": !0,
    email: !0,
    month: !0,
    number: !0,
    password: !0,
    range: !0,
    search: !0,
    tel: !0,
    text: !0,
    time: !0,
    url: !0,
    week: !0
  };
  function th(t) {
    var e = t && t.nodeName && t.nodeName.toLowerCase();
    return e === "input" ? !!np[t.type] : e === "textarea";
  }
  function eh(t, e, n, a) {
    Zl ? Ql ? Ql.push(a) : Ql = [a] : Zl = a, e = vr(e, "onChange"), 0 < e.length && (n = new ps(
      "onChange",
      "change",
      null,
      n,
      a
    ), t.push({ event: n, listeners: e }));
  }
  var Fi = null, Ii = null;
  function ap(t) {
    Y1(t, 0);
  }
  function vs(t) {
    var e = Vi(t);
    if (jf(e)) return t;
  }
  function nh(t, e) {
    if (t === "change") return e;
  }
  var ah = !1;
  if (ua) {
    var wu;
    if (ua) {
      var Mu = "oninput" in document;
      if (!Mu) {
        var lh = document.createElement("div");
        lh.setAttribute("oninput", "return;"), Mu = typeof lh.oninput == "function";
      }
      wu = Mu;
    } else wu = !1;
    ah = wu && (!document.documentMode || 9 < document.documentMode);
  }
  function ih() {
    Fi && (Fi.detachEvent("onpropertychange", oh), Ii = Fi = null);
  }
  function oh(t) {
    if (t.propertyName === "value" && vs(Ii)) {
      var e = [];
      eh(
        e,
        Ii,
        t,
        hu(t)
      ), Vf(ap, e);
    }
  }
  function lp(t, e, n) {
    t === "focusin" ? (ih(), Fi = e, Ii = n, Fi.attachEvent("onpropertychange", oh)) : t === "focusout" && ih();
  }
  function ip(t) {
    if (t === "selectionchange" || t === "keyup" || t === "keydown")
      return vs(Ii);
  }
  function op(t, e) {
    if (t === "click") return vs(e);
  }
  function sp(t, e) {
    if (t === "input" || t === "change")
      return vs(e);
  }
  function rp(t, e) {
    return t === e && (t !== 0 || 1 / t === 1 / e) || t !== t && e !== e;
  }
  var en = typeof Object.is == "function" ? Object.is : rp;
  function Wi(t, e) {
    if (en(t, e)) return !0;
    if (typeof t != "object" || t === null || typeof e != "object" || e === null)
      return !1;
    var n = Object.keys(t), a = Object.keys(e);
    if (n.length !== a.length) return !1;
    for (a = 0; a < n.length; a++) {
      var s = n[a];
      if (!eu.call(e, s) || !en(t[s], e[s]))
        return !1;
    }
    return !0;
  }
  function Su(t) {
    if (t = t || (typeof document < "u" ? document : void 0), typeof t > "u") return null;
    try {
      return t.activeElement || t.body;
    } catch {
      return t.body;
    }
  }
  function sh(t) {
    for (; t && t.firstChild; ) t = t.firstChild;
    return t;
  }
  function rh(t, e) {
    var n = sh(t);
    t = 0;
    for (var a; n; ) {
      if (n.nodeType === 3) {
        if (a = t + n.textContent.length, t <= e && a >= e)
          return { node: n, offset: e - t };
        t = a;
      }
      t: {
        for (; n; ) {
          if (n.nextSibling) {
            n = n.nextSibling;
            break t;
          }
          n = n.parentNode;
        }
        n = void 0;
      }
      n = sh(n);
    }
  }
  function uh(t, e) {
    return t && e ? t === e ? !0 : t && t.nodeType === 3 ? !1 : e && e.nodeType === 3 ? uh(t, e.parentNode) : "contains" in t ? t.contains(e) : t.compareDocumentPosition ? !!(t.compareDocumentPosition(e) & 16) : !1 : !1;
  }
  function ch(t) {
    t = t != null && t.ownerDocument != null && t.ownerDocument.defaultView != null ? t.ownerDocument.defaultView : window;
    for (var e = Su(t.document); e instanceof t.HTMLIFrameElement; ) {
      try {
        var n = typeof e.contentWindow.location.href == "string";
      } catch {
        n = !1;
      }
      if (n) t = e.contentWindow;
      else break;
      e = Su(t.document);
    }
    return e;
  }
  function Tu(t) {
    var e = t && t.nodeName && t.nodeName.toLowerCase();
    return e && (e === "input" && (t.type === "text" || t.type === "search" || t.type === "tel" || t.type === "url" || t.type === "password") || e === "textarea" || t.contentEditable === "true");
  }
  var up = ua && "documentMode" in document && 11 >= document.documentMode, Jl = null, Eu = null, $i = null, Au = !1;
  function fh(t, e, n) {
    var a = n.window === n ? n.document : n.nodeType === 9 ? n : n.ownerDocument;
    Au || Jl == null || Jl !== Su(a) || (a = Jl, "selectionStart" in a && Tu(a) ? a = { start: a.selectionStart, end: a.selectionEnd } : (a = (a.ownerDocument && a.ownerDocument.defaultView || window).getSelection(), a = {
      anchorNode: a.anchorNode,
      anchorOffset: a.anchorOffset,
      focusNode: a.focusNode,
      focusOffset: a.focusOffset
    }), $i && Wi($i, a) || ($i = a, a = vr(Eu, "onSelect"), 0 < a.length && (e = new ps(
      "onSelect",
      "select",
      null,
      e,
      n
    ), t.push({ event: e, listeners: a }), e.target = Jl)));
  }
  function fl(t, e) {
    var n = {};
    return n[t.toLowerCase()] = e.toLowerCase(), n["Webkit" + t] = "webkit" + e, n["Moz" + t] = "moz" + e, n;
  }
  var Fl = {
    animationend: fl("Animation", "AnimationEnd"),
    animationiteration: fl("Animation", "AnimationIteration"),
    animationstart: fl("Animation", "AnimationStart"),
    transitionrun: fl("Transition", "TransitionRun"),
    transitionstart: fl("Transition", "TransitionStart"),
    transitioncancel: fl("Transition", "TransitionCancel"),
    transitionend: fl("Transition", "TransitionEnd")
  }, Ou = {}, hh = {};
  ua && (hh = document.createElement("div").style, "AnimationEvent" in window || (delete Fl.animationend.animation, delete Fl.animationiteration.animation, delete Fl.animationstart.animation), "TransitionEvent" in window || delete Fl.transitionend.transition);
  function hl(t) {
    if (Ou[t]) return Ou[t];
    if (!Fl[t]) return t;
    var e = Fl[t], n;
    for (n in e)
      if (e.hasOwnProperty(n) && n in hh)
        return Ou[t] = e[n];
    return t;
  }
  var dh = hl("animationend"), mh = hl("animationiteration"), gh = hl("animationstart"), cp = hl("transitionrun"), fp = hl("transitionstart"), hp = hl("transitioncancel"), ph = hl("transitionend"), yh = /* @__PURE__ */ new Map(), Nu = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error fullscreenChange fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(
    " "
  );
  Nu.push("scrollEnd");
  function Nn(t, e) {
    yh.set(t, e), cl(e, [t]);
  }
  var dp = 0;
  function ca(t, e) {
    if (t.name != null && t.name !== "auto") return t.name;
    if (e.autoName !== null) return e.autoName;
    t = _n.identifierPrefix;
    var n = dp++;
    return t = "_" + t + "t_" + n.toString(32) + "_", e.autoName = t;
  }
  function vh(t) {
    if (t == null || typeof t == "string")
      return t;
    var e = null, n = gi;
    if (n !== null)
      for (var a = 0; a < n.length; a++) {
        var s = t[n[a]];
        if (s != null) {
          if (s === "none") return "none";
          e = e == null ? s : e + (" " + s);
        }
      }
    return e ?? t.default;
  }
  function fa(t, e) {
    return t = vh(t), e = vh(e), e == null ? t === "auto" ? null : t : e === "auto" ? null : e;
  }
  var xs = typeof reportError == "function" ? reportError : function(t) {
    if (typeof window == "object" && typeof window.ErrorEvent == "function") {
      var e = new window.ErrorEvent("error", {
        bubbles: !0,
        cancelable: !0,
        message: typeof t == "object" && t !== null && typeof t.message == "string" ? String(t.message) : String(t),
        error: t
      });
      if (!window.dispatchEvent(e)) return;
    } else if (typeof process == "object" && typeof process.emit == "function") {
      process.emit("uncaughtException", t);
      return;
    }
    console.error(t);
  }, mn = [], Il = 0, zu = 0;
  function bs() {
    for (var t = Il, e = zu = Il = 0; e < t; ) {
      var n = mn[e];
      mn[e++] = null;
      var a = mn[e];
      mn[e++] = null;
      var s = mn[e];
      mn[e++] = null;
      var u = mn[e];
      if (mn[e++] = null, a !== null && s !== null) {
        var d = a.pending;
        d === null ? s.next = s : (s.next = d.next, d.next = s), a.pending = s;
      }
      u !== 0 && xh(n, s, u);
    }
  }
  function ws(t, e, n, a) {
    mn[Il++] = t, mn[Il++] = e, mn[Il++] = n, mn[Il++] = a, zu |= a, t.lanes |= a, t = t.alternate, t !== null && (t.lanes |= a);
  }
  function Cu(t, e, n, a) {
    return ws(t, e, n, a), Ms(t);
  }
  function dl(t, e) {
    return ws(t, null, null, e), Ms(t);
  }
  function xh(t, e, n) {
    t.lanes |= n;
    var a = t.alternate;
    a !== null && (a.lanes |= n);
    for (var s = !1, u = t.return; u !== null; )
      u.childLanes |= n, a = u.alternate, a !== null && (a.childLanes |= n), u.tag === 22 && (t = u.stateNode, t === null || t._visibility & 1 || (s = !0)), t = u, u = u.return;
    return t.tag === 3 ? (u = t.stateNode, s && e !== null && (s = 31 - Pe(n), t = u.hiddenUpdates, a = t[s], a === null ? t[s] = [e] : a.push(e), e.lane = n | 536870912), u) : null;
  }
  function Ms(t) {
    if (50 < wo)
      throw wo = 0, fr = null, Error(o(185));
    for (var e = t.return; e !== null; )
      t = e, e = t.return;
    return t.tag === 3 ? t.stateNode : null;
  }
  var Wl = {};
  function mp(t, e, n, a) {
    this.tag = t, this.key = n, this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null, this.index = 0, this.refCleanup = this.ref = null, this.pendingProps = e, this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null, this.mode = a, this.subtreeFlags = this.flags = 0, this.deletions = null, this.childLanes = this.lanes = 0, this.alternate = null;
  }
  function Ye(t, e, n, a) {
    return new mp(t, e, n, a);
  }
  function Ru(t) {
    return t = t.prototype, !(!t || !t.isReactComponent);
  }
  function ha(t, e) {
    var n = t.alternate;
    return n === null ? (n = Ye(
      t.tag,
      e,
      t.key,
      t.mode
    ), n.elementType = t.elementType, n.type = t.type, n.stateNode = t.stateNode, n.alternate = t, t.alternate = n) : (n.pendingProps = e, n.type = t.type, n.flags = 0, n.subtreeFlags = 0, n.deletions = null), n.flags = t.flags & 1206910976, n.childLanes = t.childLanes, n.lanes = t.lanes, n.child = t.child, n.memoizedProps = t.memoizedProps, n.memoizedState = t.memoizedState, n.updateQueue = t.updateQueue, e = t.dependencies, n.dependencies = e === null ? null : { lanes: e.lanes, firstContext: e.firstContext }, n.sibling = t.sibling, n.index = t.index, n.ref = t.ref, n.refCleanup = t.refCleanup, n;
  }
  function bh(t, e) {
    t.flags &= 1206910978;
    var n = t.alternate;
    return n === null ? (t.childLanes = 0, t.lanes = e, t.child = null, t.subtreeFlags = 0, t.memoizedProps = null, t.memoizedState = null, t.updateQueue = null, t.dependencies = null, t.stateNode = null) : (t.childLanes = n.childLanes, t.lanes = n.lanes, t.child = n.child, t.subtreeFlags = 0, t.deletions = null, t.memoizedProps = n.memoizedProps, t.memoizedState = n.memoizedState, t.updateQueue = n.updateQueue, t.type = n.type, e = n.dependencies, t.dependencies = e === null ? null : {
      lanes: e.lanes,
      firstContext: e.firstContext
    }), t;
  }
  function Ss(t, e, n, a, s, u) {
    var d = 0;
    if (a = t, typeof a == "function") Ru(a) && (d = 1);
    else if (typeof a == "string")
      d = Y5(
        t,
        n,
        Xn.current
      ) ? 26 : t === "html" || t === "head" || t === "body" ? 27 : 5;
    else
      t: switch (a) {
        case Et:
          return t = Ye(31, n, e, s), t.elementType = Et, t.lanes = u, t;
        case P:
          return ml(n.children, s, u, e);
        case k:
          d = 8, s |= 24;
          break;
        case V:
          return t = Ye(12, n, e, s | 2), t.elementType = V, t.lanes = u, t;
        case Q:
          return t = Ye(13, n, e, s), t.elementType = Q, t.lanes = u, t;
        case K:
          return t = Ye(19, n, e, s), t.elementType = K, t.lanes = u, t;
        case ie:
        case C:
          return t = s | 32, t = Ye(30, n, e, t), t.elementType = C, t.lanes = u, t.stateNode = {
            autoName: null,
            paired: null,
            clones: null,
            ref: null
          }, t;
        default:
          if (typeof a == "object" && a !== null)
            switch (a.$$typeof) {
              case tt:
                d = 10;
                break t;
              case I:
                d = 9;
                break t;
              case B:
                d = 11;
                break t;
              case at:
                d = 14;
                break t;
              case it:
                d = 16, a = null;
                break t;
            }
          d = 29, n = Error(
            o(130, t === null ? "null" : typeof t, "")
          ), a = null;
      }
    return e = Ye(d, n, e, s), e.elementType = t, e.type = a, e.lanes = u, e;
  }
  function ml(t, e, n, a) {
    return t = Ye(7, t, a, e), t.lanes = n, t;
  }
  function _u(t, e, n) {
    return t = Ye(6, t, null, e), t.lanes = n, t;
  }
  function wh(t) {
    var e = Ye(18, null, null, 0);
    return e.stateNode = t, e;
  }
  function Du(t, e, n) {
    return e = Ye(
      4,
      t.children !== null ? t.children : [],
      t.key,
      e
    ), e.lanes = n, e.stateNode = {
      containerInfo: t.containerInfo,
      pendingChildren: null,
      implementation: t.implementation
    }, e;
  }
  var Mh = /* @__PURE__ */ new WeakMap();
  function gn(t, e) {
    if (typeof t == "object" && t !== null) {
      var n = Mh.get(t);
      return n !== void 0 ? n : (e = {
        value: t,
        source: e,
        stack: pf(e)
      }, Mh.set(t, e), e);
    }
    return {
      value: t,
      source: e,
      stack: pf(e)
    };
  }
  var $l = [], Pl = 0, Ts = null, Pi = 0, pn = [], yn = 0, Da = null, Qn = 1, Kn = "";
  function da(t, e) {
    $l[Pl++] = Pi, $l[Pl++] = Ts, Ts = t, Pi = e;
  }
  function Sh(t, e, n) {
    pn[yn++] = Qn, pn[yn++] = Kn, pn[yn++] = Da, Da = t;
    var a = Qn;
    t = Kn;
    var s = 32 - Pe(a) - 1;
    a &= ~(1 << s), n += 1;
    var u = 32 - Pe(e) + s;
    if (30 < u) {
      var d = s - s % 5;
      u = (a & (1 << d) - 1).toString(32), a >>= d, s -= d, Qn = 1 << 32 - Pe(e) + s | n << s | a, Kn = u + t;
    } else
      Qn = 1 << u | n << s | a, Kn = t;
  }
  function Es(t) {
    t.return !== null && (da(t, 1), Sh(t, 1, 0));
  }
  function ku(t) {
    for (; t === Ts; )
      Ts = $l[--Pl], $l[Pl] = null, Pi = $l[--Pl], $l[Pl] = null;
    for (; t === Da; )
      Da = pn[--yn], pn[yn] = null, Kn = pn[--yn], pn[yn] = null, Qn = pn[--yn], pn[yn] = null;
  }
  function Th(t, e) {
    pn[yn++] = Qn, pn[yn++] = Kn, pn[yn++] = Da, Qn = e.id, Kn = e.overflow, Da = t;
  }
  var xe = null, Qt = null, vt = !1, ka = null, vn = !1, Bu = Error(o(519));
  function Ba(t) {
    var e = Error(
      o(
        418,
        1 < arguments.length && arguments[1] !== void 0 && arguments[1] ? "text" : "HTML",
        ""
      )
    );
    throw to(gn(e, t)), Bu;
  }
  function Eh(t) {
    var e = t.stateNode, n = t.type, a = t.memoizedProps;
    switch (e[Se] = t, e[Le] = a, n) {
      case "dialog":
        bt("cancel", e), bt("close", e);
        break;
      case "iframe":
      case "object":
      case "embed":
        bt("load", e);
        break;
      case "video":
      case "audio":
        for (n = 0; n < So.length; n++)
          bt(So[n], e);
        break;
      case "source":
        bt("error", e);
        break;
      case "img":
      case "image":
      case "link":
        bt("error", e), bt("load", e);
        break;
      case "details":
        bt("toggle", e);
        break;
      case "input":
        bt("invalid", e), Uf(
          e,
          a.value,
          a.defaultValue,
          a.checked,
          a.defaultChecked,
          a.type,
          a.name,
          !0
        );
        break;
      case "select":
        bt("invalid", e);
        break;
      case "textarea":
        bt("invalid", e), qf(e, a.value, a.defaultValue, a.children);
    }
    n = a.children, typeof n != "string" && typeof n != "number" && typeof n != "bigint" || e.textContent === "" + n || a.suppressHydrationWarning === !0 || Q1(e.textContent, n) ? (a.popover != null && (bt("beforetoggle", e), bt("toggle", e)), a.onScroll != null && bt("scroll", e), a.onScrollEnd != null && bt("scrollend", e), a.onClick != null && (e.onclick = Zn), e = !0) : e = !1, e || Ba(t, !0);
  }
  function As(t) {
    for (xe = t.return; xe; )
      switch (xe.tag) {
        case 5:
        case 31:
        case 13:
          vn = !1;
          return;
        case 27:
        case 3:
          vn = !0;
          return;
        default:
          xe = xe.return;
      }
  }
  function ti(t) {
    if (t !== xe) return !1;
    if (!vt) return As(t), vt = !0, !1;
    var e = t.tag, n;
    if ((n = e !== 3 && e !== 27) && ((n = e === 5) && (n = t.type, n = !(n !== "form" && n !== "button") || fc(t.type, t.memoizedProps)), n = !n), n && Qt && Ba(t), As(t), e === 13) {
      if (t = t.memoizedState, t = t !== null ? t.dehydrated : null, !t) throw Error(o(317));
      Qt = f2(t);
    } else if (e === 31) {
      if (t = t.memoizedState, t = t !== null ? t.dehydrated : null, !t) throw Error(o(317));
      Qt = f2(t);
    } else
      e === 27 ? (e = Qt, Wa(t.type) ? (t = bc, bc = null, Qt = t) : Qt = e) : Qt = xe ? bn(t.stateNode.nextSibling) : null;
    return !0;
  }
  function gl() {
    Qt = xe = null, vt = !1;
  }
  function ju() {
    var t = ka;
    return t !== null && (Ze === null ? Ze = t : Ze.push.apply(
      Ze,
      t
    ), ka = null), t;
  }
  function to(t) {
    ka === null ? ka = [t] : ka.push(t);
  }
  var Uu = Vn(null), pl = null, ma = null;
  function ja(t, e, n) {
    Zt(Uu, e._currentValue), e._currentValue = n;
  }
  function ga(t) {
    t._currentValue = Uu.current, Me(Uu);
  }
  function Os(t, e, n) {
    for (; t !== null; ) {
      var a = t.alternate;
      if ((t.childLanes & e) !== e ? (t.childLanes |= e, a !== null && (a.childLanes |= e)) : a !== null && (a.childLanes & e) !== e && (a.childLanes |= e), t === n) break;
      t = t.return;
    }
  }
  function Gu(t, e, n, a) {
    var s = t.child;
    for (s !== null && (s.return = t); s !== null; ) {
      var u = s.dependencies;
      if (u !== null) {
        var d = s.child;
        u = u.firstContext;
        t: for (; u !== null; ) {
          var v = u;
          u = s;
          for (var T = 0; T < e.length; T++)
            if (v.context === e[T]) {
              u.lanes |= n, v = u.alternate, v !== null && (v.lanes |= n), Os(
                u.return,
                n,
                t
              ), a || (d = null);
              break t;
            }
          u = v.next;
        }
      } else if (s.tag === 18) {
        if (d = s.return, d === null) throw Error(o(341));
        d.lanes |= n, u = d.alternate, u !== null && (u.lanes |= n), Os(d, n, t), d = null;
      } else
        s.tag === 13 && s.memoizedState !== null && s.memoizedState.dehydrated === null ? (s.lanes |= n, d = s.alternate, d !== null && (d.lanes |= n), Os(
          s.return,
          n,
          t
        ), d = s.child, d = d !== null ? d.sibling : null) : d = s.child;
      if (d !== null) d.return = s;
      else
        for (d = s; d !== null; ) {
          if (d === t) {
            d = null;
            break;
          }
          if (s = d.sibling, s !== null) {
            s.return = d.return, d = s;
            break;
          }
          d = d.return;
        }
      s = d;
    }
  }
  function yl(t, e, n, a) {
    t = null;
    for (var s = e, u = !1; s !== null; ) {
      if (!u) {
        if ((s.flags & 524288) !== 0) u = !0;
        else if ((s.flags & 262144) !== 0) break;
      }
      if (s.tag === 10) {
        var d = s.alternate;
        if (d === null) throw Error(o(387));
        if (d = d.memoizedProps, d !== null) {
          var v = s.type;
          en(s.pendingProps.value, d.value) || (t !== null ? t.push(v) : t = [v]);
        }
      } else if (s === ts.current) {
        if (d = s.alternate, d === null) throw Error(o(387));
        d.memoizedState.memoizedState !== s.memoizedState.memoizedState && (t !== null ? t.push(Ei) : t = [Ei]);
      }
      s = s.return;
    }
    return t !== null && Gu(
      e,
      t,
      n,
      a
    ), e.flags |= 262144, t !== null;
  }
  function Ns(t) {
    for (t = t.firstContext; t !== null; ) {
      if (!en(
        t.context._currentValue,
        t.memoizedValue
      ))
        return !0;
      t = t.next;
    }
    return !1;
  }
  function vl(t) {
    pl = t, ma = null, t = t.dependencies, t !== null && (t.firstContext = null);
  }
  function Te(t) {
    return Ah(pl, t);
  }
  function zs(t, e) {
    return pl === null && vl(t), Ah(t, e);
  }
  function Ah(t, e) {
    var n = e._currentValue;
    if (e = { context: e, memoizedValue: n, next: null }, ma === null) {
      if (t === null) throw Error(o(308));
      ma = e, t.dependencies = { lanes: 0, firstContext: e }, t.flags |= 524288;
    } else ma = ma.next = e;
    return n;
  }
  var gp = typeof AbortController < "u" ? AbortController : function() {
    var t = [], e = this.signal = {
      aborted: !1,
      addEventListener: function(n, a) {
        t.push(a);
      }
    };
    this.abort = function() {
      e.aborted = !0, t.forEach(function(n) {
        return n();
      });
    };
  }, pp = r.unstable_scheduleCallback, yp = r.unstable_NormalPriority, se = {
    $$typeof: tt,
    Consumer: null,
    Provider: null,
    _currentValue: null,
    _currentValue2: null,
    _threadCount: 0
  };
  function qu() {
    return {
      controller: new gp(),
      data: /* @__PURE__ */ new Map(),
      refCount: 0
    };
  }
  function eo(t) {
    t.refCount--, t.refCount === 0 && pp(yp, function() {
      t.controller.abort();
    });
  }
  function Oh(t, e) {
    if ((t.pendingLanes & 4194048) !== 0) {
      var n = t.transitionTypes;
      for (n === null && (n = t.transitionTypes = []), t = 0; t < e.length; t++) {
        var a = e[t];
        n.indexOf(a) === -1 && n.push(a);
      }
    }
  }
  var no = null;
  function vp(t) {
    var e = t.transitionTypes;
    return t.transitionTypes = null, e;
  }
  var ao = null, Hu = 0, xl = 0, ei = null;
  function xp(t, e) {
    if (ao === null) {
      var n = ao = [];
      Hu = 0, xl = nc(), ei = {
        status: "pending",
        value: void 0,
        then: function(a) {
          n.push(a);
        }
      };
    }
    return Hu++, e.then(Nh, Nh), e;
  }
  function Nh() {
    if (--Hu === 0 && (no = null, ao !== null)) {
      ei !== null && (ei.status = "fulfilled");
      var t = ao;
      ao = null, xl = 0, ei = null;
      for (var e = 0; e < t.length; e++) (0, t[e])();
    }
  }
  function bp(t, e) {
    var n = [], a = {
      status: "pending",
      value: null,
      reason: null,
      then: function(s) {
        n.push(s);
      }
    };
    return t.then(
      function() {
        a.status = "fulfilled", a.value = e;
        for (var s = 0; s < n.length; s++) (0, n[s])(e);
      },
      function(s) {
        for (a.status = "rejected", a.reason = s, s = 0; s < n.length; s++)
          (0, n[s])(void 0);
      }
    ), a;
  }
  var zh = ot.S;
  ot.S = function(t, e) {
    if (w1 = We(), typeof e == "object" && e !== null && typeof e.then == "function" && xp(t, e), no !== null)
      for (var n = xi; n !== null; )
        Oh(n, no), n = n.next;
    if (n = t.types, n !== null) {
      for (var a = xi; a !== null; )
        Oh(a, n), a = a.next;
      if (xl !== 0) {
        a = no, a === null && (a = no = []);
        for (var s = 0; s < n.length; s++) {
          var u = n[s];
          a.indexOf(u) === -1 && a.push(u);
        }
      }
    }
    zh !== null && zh(t, e);
  };
  var bl = Vn(null);
  function Lu() {
    var t = bl.current;
    return t !== null ? t : Vt.pooledCache;
  }
  function Cs(t, e) {
    e === null ? Zt(bl, bl.current) : Zt(bl, e.pool);
  }
  function Ch() {
    var t = Lu();
    return t === null ? null : { parent: se._currentValue, pool: t };
  }
  var ni = Error(o(460)), Yu = Error(o(474)), Rs = Error(o(542)), _s = { then: function() {
  } };
  function Rh(t) {
    return t = t.status, t === "fulfilled" || t === "rejected";
  }
  function _h(t, e, n) {
    switch (n = t[n], n === void 0 ? t.push(e) : n !== e && (e.then(Zn, Zn), e = n), e.status) {
      case "fulfilled":
        return e.value;
      case "rejected":
        throw t = e.reason, kh(t), t === void 0 && !("reason" in e) ? Error(o(600)) : t;
      default:
        if (typeof e.status == "string") e.then(Zn, Zn);
        else {
          if (t = Vt, t !== null && 100 < t.shellSuspendCounter)
            throw Error(o(482));
          t = e, t.status = "pending", t.then(
            function(a) {
              if (e.status === "pending") {
                var s = e;
                s.status = "fulfilled", s.value = a;
              }
            },
            function(a) {
              if (e.status === "pending") {
                var s = e;
                s.status = "rejected", s.reason = a;
              }
            }
          );
        }
        switch (e.status) {
          case "fulfilled":
            return e.value;
          case "rejected":
            throw t = e.reason, kh(t), t;
        }
        throw Ml = e, ni;
    }
  }
  function wl(t) {
    try {
      var e = t._init;
      return e(t._payload);
    } catch (n) {
      throw n !== null && typeof n == "object" && typeof n.then == "function" ? (Ml = n, ni) : n;
    }
  }
  var Ml = null;
  function Dh() {
    if (Ml === null) throw Error(o(459));
    var t = Ml;
    return Ml = null, t;
  }
  function kh(t) {
    if (t === ni || t === Rs)
      throw Error(o(483));
  }
  var ai = null, lo = 0;
  function Ds(t) {
    var e = lo;
    return lo += 1, ai === null && (ai = []), _h(ai, t, e);
  }
  function Ua(t, e) {
    e = e.props.ref, t.ref = e !== void 0 ? e : null;
  }
  function ks(t, e) {
    throw e.$$typeof === nt ? Error(o(525)) : (t = Object.prototype.toString.call(e), Error(
      o(
        31,
        t === "[object Object]" ? "object with keys {" + Object.keys(e).join(", ") + "}" : t
      )
    ));
  }
  function Bh(t) {
    function e(_, N) {
      if (t) {
        var j = _.deletions;
        j === null ? (_.deletions = [N], _.flags |= 16) : j.push(N);
      }
    }
    function n(_, N) {
      if (!t) return null;
      for (; N !== null; )
        e(_, N), N = N.sibling;
      return null;
    }
    function a(_) {
      for (var N = /* @__PURE__ */ new Map(); _ !== null; )
        _.key === null ? N.set(_.index, _) : N.set(_.key, _), _ = _.sibling;
      return N;
    }
    function s(_, N) {
      return _ = ha(_, N), _.index = 0, _.sibling = null, _;
    }
    function u(_, N, j) {
      return _.index = j, t ? (j = _.alternate, j !== null ? (j = j.index, j < N ? (_.flags |= 2, N) : j) : (_.flags |= 134217730, N)) : (_.flags |= 1048576, N);
    }
    function d(_) {
      return t && _.alternate === null && (_.flags |= 134217730), _;
    }
    function v(_, N, j, H) {
      return N === null || N.tag !== 6 ? (N = _u(j, _.mode, H), N.return = _, N) : (N = s(N, j), N.return = _, N);
    }
    function T(_, N, j, H) {
      var et = j.type;
      return et === P ? (_ = q(
        _,
        N,
        j.props.children,
        H,
        j.key
      ), Ua(_, j), _) : N !== null && (N.elementType === et || typeof et == "object" && et !== null && et.$$typeof === it && wl(et) === N.type) ? (N = s(N, j.props), Ua(N, j), N.return = _, N) : (N = Ss(
        j.type,
        j.key,
        j.props,
        null,
        _.mode,
        H
      ), Ua(N, j), N.return = _, N);
    }
    function D(_, N, j, H) {
      return N === null || N.tag !== 4 || N.stateNode.containerInfo !== j.containerInfo || N.stateNode.implementation !== j.implementation ? (N = Du(j, _.mode, H), N.return = _, N) : (N = s(N, j.children || []), N.return = _, N);
    }
    function q(_, N, j, H, et) {
      return N === null || N.tag !== 7 ? (N = ml(
        j,
        _.mode,
        H,
        et
      ), N.return = _, N) : (N = s(N, j), N.return = _, N);
    }
    function L(_, N, j) {
      if (typeof N == "string" && N !== "" || typeof N == "number" || typeof N == "bigint")
        return N = _u(
          "" + N,
          _.mode,
          j
        ), N.return = _, N;
      if (typeof N == "object" && N !== null) {
        switch (N.$$typeof) {
          case ut:
            return j = Ss(
              N.type,
              N.key,
              N.props,
              null,
              _.mode,
              j
            ), Ua(j, N), j.return = _, j;
          case wt:
            return N = Du(
              N,
              _.mode,
              j
            ), N.return = _, N;
          case it:
            return N = wl(N), L(_, N, j);
        }
        if (Ct(N) || ft(N))
          return N = ml(
            N,
            _.mode,
            j,
            null
          ), N.return = _, N;
        if (typeof N.then == "function")
          return L(_, Ds(N), j);
        if (N.$$typeof === tt)
          return L(
            _,
            zs(_, N),
            j
          );
        ks(_, N);
      }
      return null;
    }
    function R(_, N, j, H) {
      var et = N !== null ? N.key : null;
      if (typeof j == "string" && j !== "" || typeof j == "number" || typeof j == "bigint")
        return et !== null ? null : v(_, N, "" + j, H);
      if (typeof j == "object" && j !== null) {
        switch (j.$$typeof) {
          case ut:
            return j.key === et ? T(_, N, j, H) : null;
          case wt:
            return j.key === et ? D(_, N, j, H) : null;
          case it:
            return j = wl(j), R(_, N, j, H);
        }
        if (Ct(j) || ft(j))
          return et !== null ? null : q(_, N, j, H, null);
        if (typeof j.then == "function")
          return R(
            _,
            N,
            Ds(j),
            H
          );
        if (j.$$typeof === tt)
          return R(
            _,
            N,
            zs(_, j),
            H
          );
        ks(_, j);
      }
      return null;
    }
    function G(_, N, j, H, et) {
      if (typeof H == "string" && H !== "" || typeof H == "number" || typeof H == "bigint")
        return _ = _.get(j) || null, v(N, _, "" + H, et);
      if (typeof H == "object" && H !== null) {
        switch (H.$$typeof) {
          case ut:
            return _ = _.get(
              H.key === null ? j : H.key
            ) || null, T(N, _, H, et);
          case wt:
            return _ = _.get(
              H.key === null ? j : H.key
            ) || null, D(N, _, H, et);
          case it:
            return H = wl(H), G(
              _,
              N,
              j,
              H,
              et
            );
        }
        if (Ct(H) || ft(H))
          return _ = _.get(j) || null, q(N, _, H, et, null);
        if (typeof H.then == "function")
          return G(
            _,
            N,
            j,
            Ds(H),
            et
          );
        if (H.$$typeof === tt)
          return G(
            _,
            N,
            j,
            zs(N, H),
            et
          );
        ks(N, H);
      }
      return null;
    }
    function W(_, N, j, H) {
      for (var et = null, St = null, st = N, ht = N = 0, ce = null; st !== null && ht < j.length; ht++) {
        st.index > ht ? (ce = st, st = null) : ce = st.sibling;
        var Tt = R(
          _,
          st,
          j[ht],
          H
        );
        if (Tt === null) {
          st === null && (st = ce);
          break;
        }
        t && st && Tt.alternate === null && e(_, st), N = u(Tt, N, ht), St === null ? et = Tt : St.sibling = Tt, St = Tt, st = ce;
      }
      if (ht === j.length)
        return n(_, st), vt && da(_, ht), et;
      if (st === null) {
        for (; ht < j.length; ht++)
          st = L(_, j[ht], H), st !== null && (N = u(
            st,
            N,
            ht
          ), St === null ? et = st : St.sibling = st, St = st);
        return vt && da(_, ht), et;
      }
      for (st = a(st); ht < j.length; ht++)
        ce = G(
          st,
          _,
          ht,
          j[ht],
          H
        ), ce !== null && (t && (Tt = ce.alternate, Tt !== null && st.delete(Tt.key === null ? ht : Tt.key)), N = u(
          ce,
          N,
          ht
        ), St === null ? et = ce : St.sibling = ce, St = ce);
      return t && st.forEach(function(nl) {
        return e(_, nl);
      }), vt && da(_, ht), et;
    }
    function lt(_, N, j, H) {
      if (j == null) throw Error(o(151));
      for (var et = null, St = null, st = N, ht = N = 0, ce = null, Tt = j.next(); st !== null && !Tt.done; ht++, Tt = j.next()) {
        st.index > ht ? (ce = st, st = null) : ce = st.sibling;
        var nl = R(_, st, Tt.value, H);
        if (nl === null) {
          st === null && (st = ce);
          break;
        }
        t && st && nl.alternate === null && e(_, st), N = u(nl, N, ht), St === null ? et = nl : St.sibling = nl, St = nl, st = ce;
      }
      if (Tt.done)
        return n(_, st), vt && da(_, ht), et;
      if (st === null) {
        for (; !Tt.done; ht++, Tt = j.next())
          Tt = L(_, Tt.value, H), Tt !== null && (N = u(Tt, N, ht), St === null ? et = Tt : St.sibling = Tt, St = Tt);
        return vt && da(_, ht), et;
      }
      for (st = a(st); !Tt.done; ht++, Tt = j.next())
        Tt = G(st, _, ht, Tt.value, H), Tt !== null && (t && (ce = Tt.alternate, ce !== null && st.delete(
          ce.key === null ? ht : ce.key
        )), N = u(Tt, N, ht), St === null ? et = Tt : St.sibling = Tt, St = Tt);
      return t && st.forEach(function(t3) {
        return e(_, t3);
      }), vt && da(_, ht), et;
    }
    function yt(_, N, j, H) {
      if (typeof j == "object" && j !== null && j.type === P && j.key === null && j.props.ref === void 0 && (j = j.props.children), typeof j == "object" && j !== null) {
        switch (j.$$typeof) {
          case ut:
            t: {
              for (var et = j.key; N !== null; ) {
                if (N.key === et) {
                  if (et = j.type, et === P) {
                    if (N.tag === 7) {
                      n(
                        _,
                        N.sibling
                      ), H = s(
                        N,
                        j.props.children
                      ), Ua(H, j), H.return = _, _ = H;
                      break t;
                    }
                  } else if (N.elementType === et || typeof et == "object" && et !== null && et.$$typeof === it && wl(et) === N.type) {
                    n(
                      _,
                      N.sibling
                    ), H = s(N, j.props), Ua(H, j), H.return = _, _ = H;
                    break t;
                  }
                  n(_, N);
                  break;
                } else e(_, N);
                N = N.sibling;
              }
              j.type === P ? (H = ml(
                j.props.children,
                _.mode,
                H,
                j.key
              ), Ua(H, j), H.return = _, _ = H) : (H = Ss(
                j.type,
                j.key,
                j.props,
                null,
                _.mode,
                H
              ), Ua(H, j), H.return = _, _ = H);
            }
            return d(_);
          case wt:
            t: {
              for (et = j.key; N !== null; ) {
                if (N.key === et)
                  if (N.tag === 4 && N.stateNode.containerInfo === j.containerInfo && N.stateNode.implementation === j.implementation) {
                    n(
                      _,
                      N.sibling
                    ), H = s(N, j.children || []), H.return = _, _ = H;
                    break t;
                  } else {
                    n(_, N);
                    break;
                  }
                else e(_, N);
                N = N.sibling;
              }
              H = Du(j, _.mode, H), H.return = _, _ = H;
            }
            return d(_);
          case it:
            return j = wl(j), yt(
              _,
              N,
              j,
              H
            );
        }
        if (Ct(j))
          return W(
            _,
            N,
            j,
            H
          );
        if (ft(j)) {
          if (et = ft(j), typeof et != "function") throw Error(o(150));
          return j = et.call(j), lt(
            _,
            N,
            j,
            H
          );
        }
        if (typeof j.then == "function")
          return yt(
            _,
            N,
            Ds(j),
            H
          );
        if (j.$$typeof === tt)
          return yt(
            _,
            N,
            zs(_, j),
            H
          );
        ks(_, j);
      }
      return typeof j == "string" && j !== "" || typeof j == "number" || typeof j == "bigint" ? (j = "" + j, N !== null && N.tag === 6 ? (n(_, N.sibling), H = s(N, j), H.return = _, _ = H) : (n(_, N), H = _u(j, _.mode, H), H.return = _, _ = H), d(_)) : n(_, N);
    }
    return function(_, N, j, H) {
      try {
        lo = 0;
        var et = yt(
          _,
          N,
          j,
          H
        );
        return ai = null, et;
      } catch (st) {
        if (st === ni || st === Rs) throw st;
        var St = Ye(29, st, null, _.mode);
        return St.lanes = H, St.return = _, St;
      } finally {
      }
    };
  }
  var Sl = Bh(!0), jh = Bh(!1), Ga = !1;
  function Vu(t) {
    t.updateQueue = {
      baseState: t.memoizedState,
      firstBaseUpdate: null,
      lastBaseUpdate: null,
      shared: { pending: null, lanes: 0, hiddenCallbacks: null },
      callbacks: null
    };
  }
  function Xu(t, e) {
    t = t.updateQueue, e.updateQueue === t && (e.updateQueue = {
      baseState: t.baseState,
      firstBaseUpdate: t.firstBaseUpdate,
      lastBaseUpdate: t.lastBaseUpdate,
      shared: t.shared,
      callbacks: null
    });
  }
  function qa(t) {
    return { lane: t, tag: 0, payload: null, callback: null, next: null };
  }
  function Ha(t, e, n) {
    var a = t.updateQueue;
    if (a === null) return null;
    if (a = a.shared, (Rt & 2) !== 0) {
      var s = a.pending;
      return s === null ? e.next = e : (e.next = s.next, s.next = e), a.pending = e, e = Ms(t), xh(t, null, n), e;
    }
    return ws(t, a, e, n), Ms(t);
  }
  function io(t, e, n) {
    if (e = e.updateQueue, e !== null && (e = e.shared, (n & 4194048) !== 0)) {
      var a = e.lanes;
      a &= t.pendingLanes, n |= a, e.lanes = n, Sf(t, n);
    }
  }
  function Zu(t, e) {
    var n = t.updateQueue, a = t.alternate;
    if (a !== null && (a = a.updateQueue, n === a)) {
      var s = null, u = null;
      if (n = n.firstBaseUpdate, n !== null) {
        do {
          var d = {
            lane: n.lane,
            tag: n.tag,
            payload: n.payload,
            callback: null,
            next: null
          };
          u === null ? s = u = d : u = u.next = d, n = n.next;
        } while (n !== null);
        u === null ? s = u = e : u = u.next = e;
      } else s = u = e;
      n = {
        baseState: a.baseState,
        firstBaseUpdate: s,
        lastBaseUpdate: u,
        shared: a.shared,
        callbacks: a.callbacks
      }, t.updateQueue = n;
      return;
    }
    t = n.lastBaseUpdate, t === null ? n.firstBaseUpdate = e : t.next = e, n.lastBaseUpdate = e;
  }
  var Qu = !1;
  function oo() {
    if (Qu) {
      var t = ei;
      if (t !== null) throw t;
    }
  }
  function so(t, e, n, a) {
    Qu = !1;
    var s = t.updateQueue;
    Ga = !1;
    var u = s.firstBaseUpdate, d = s.lastBaseUpdate, v = s.shared.pending;
    if (v !== null) {
      s.shared.pending = null;
      var T = v, D = T.next;
      T.next = null, d === null ? u = D : d.next = D, d = T;
      var q = t.alternate;
      q !== null && (q = q.updateQueue, v = q.lastBaseUpdate, v !== d && (v === null ? q.firstBaseUpdate = D : v.next = D, q.lastBaseUpdate = T));
    }
    if (u !== null) {
      var L = s.baseState;
      d = 0, q = D = T = null, v = u;
      do {
        var R = v.lane & -536870913, G = R !== v.lane;
        if (G ? (Mt & R) === R : (a & R) === R) {
          R !== 0 && R === xl && (Qu = !0), q !== null && (q = q.next = {
            lane: 0,
            tag: v.tag,
            payload: v.payload,
            callback: null,
            next: null
          });
          t: {
            var W = t, lt = v;
            R = e;
            var yt = n;
            switch (lt.tag) {
              case 1:
                if (W = lt.payload, typeof W == "function") {
                  L = W.call(yt, L, R);
                  break t;
                }
                L = W;
                break t;
              case 3:
                W.flags = W.flags & -65537 | 128;
              case 0:
                if (W = lt.payload, R = typeof W == "function" ? W.call(yt, L, R) : W, R == null) break t;
                L = Y({}, L, R);
                break t;
              case 2:
                Ga = !0;
            }
          }
          R = v.callback, R !== null && (t.flags |= 64, G && (t.flags |= 8192), G = s.callbacks, G === null ? s.callbacks = [R] : G.push(R));
        } else
          G = {
            lane: R,
            tag: v.tag,
            payload: v.payload,
            callback: v.callback,
            next: null
          }, q === null ? (D = q = G, T = L) : q = q.next = G, d |= R;
        if (v = v.next, v === null) {
          if (v = s.shared.pending, v === null)
            break;
          G = v, v = G.next, G.next = null, s.lastBaseUpdate = G, s.shared.pending = null;
        }
      } while (!0);
      q === null && (T = L), s.baseState = T, s.firstBaseUpdate = D, s.lastBaseUpdate = q, u === null && (s.shared.lanes = 0), Ka |= d, t.lanes = d, t.memoizedState = L;
    }
  }
  function Uh(t, e) {
    if (typeof t != "function")
      throw Error(o(191, t));
    t.call(e);
  }
  function Gh(t, e) {
    var n = t.callbacks;
    if (n !== null)
      for (t.callbacks = null, t = 0; t < n.length; t++)
        Uh(n[t], e);
  }
  var La = Vn(null), Bs = Vn(0);
  function qh(t, e) {
    t = ba, Zt(Bs, t), Zt(La, e), ba = t | e.baseLanes;
  }
  function Ku() {
    Zt(Bs, ba), Zt(La, La.current);
  }
  function Ju() {
    ba = Bs.current, Me(La), Me(Bs);
  }
  var Ee = Vn(null), _e = null;
  function Ya(t) {
    var e = t.alternate;
    Zt(Ae, Ae.current & 1), Zt(Ee, t), _e === null && (e === null || La.current !== null || e.memoizedState !== null) && (_e = t);
  }
  function Fu(t) {
    Zt(Ae, Ae.current), Zt(Ee, t), _e === null && (_e = t);
  }
  function Hh(t) {
    t.tag === 22 ? (Zt(Ae, Ae.current), Zt(Ee, t), _e === null && (_e = t)) : Va();
  }
  function Va() {
    Zt(Ae, Ae.current), Zt(Ee, Ee.current);
  }
  function nn(t) {
    Me(Ee), _e === t && (_e = null), Me(Ae);
  }
  var Ae = Vn(0);
  function ro(t, e) {
    Zt(Ee, Ee.current), Zt(Ae, e);
  }
  function Iu(t) {
    Me(Ae), Me(Ee), _e === t && (_e = null);
  }
  function js(t) {
    for (var e = t; e !== null; ) {
      if (e.tag === 13) {
        var n = e.memoizedState;
        if (n !== null && (n = n.dehydrated, n === null || vc(n) || xc(n)))
          return e;
      } else if (e.tag === 19 && e.memoizedProps.revealOrder !== "independent") {
        if ((e.flags & 128) !== 0) return e;
      } else if (e.child !== null) {
        e.child.return = e, e = e.child;
        continue;
      }
      if (e === t) break;
      for (; e.sibling === null; ) {
        if (e.return === null || e.return === t) return null;
        e = e.return;
      }
      e.sibling.return = e.return, e = e.sibling;
    }
    return null;
  }
  var pa = 0, pt = null, Ht = null, re = null, Us = !1, li = !1, Tl = !1, Gs = 0, uo = 0, ii = null, wp = 0;
  function ae() {
    throw Error(o(321));
  }
  function Wu(t, e) {
    if (e === null) return !1;
    for (var n = 0; n < e.length && n < t.length; n++)
      if (!en(t[n], e[n])) return !1;
    return !0;
  }
  function $u(t, e, n, a, s, u) {
    return pa = u, pt = e, e.memoizedState = null, e.updateQueue = null, e.lanes = 0, ot.H = t === null || t.memoizedState === null ? Sd : Td, Tl = !1, u = n(a, s), Tl = !1, li && (u = Yh(
      e,
      n,
      a,
      s
    )), Lh(t), u;
  }
  function Lh(t) {
    ot.H = Zs;
    var e = Ht !== null && Ht.next !== null;
    if (pa = 0, re = Ht = pt = null, Us = !1, uo = 0, ii = null, e) throw Error(o(300));
    t === null || ue || (t = t.dependencies, t !== null && Ns(t) && (ue = !0));
  }
  function Yh(t, e, n, a) {
    pt = t;
    var s = 0;
    do {
      if (li && (ii = null), uo = 0, li = !1, 25 <= s) throw Error(o(301));
      if (s += 1, re = Ht = null, t.updateQueue != null) {
        var u = t.updateQueue;
        u.lastEffect = null, u.events = null, u.stores = null, u.memoCache != null && (u.memoCache.index = 0);
      }
      ot.H = zp, u = e(n, a);
    } while (li);
    return u;
  }
  function Mp() {
    var t = ot.H, e = t.useState()[0];
    return e = typeof e.then == "function" ? co(e) : e, t = t.useState()[0], (Ht !== null ? Ht.memoizedState : null) !== t && (pt.flags |= 1024), e;
  }
  function Pu() {
    var t = Gs !== 0;
    return Gs = 0, t;
  }
  function t0(t, e, n) {
    e.updateQueue = t.updateQueue, e.flags &= -2053, t.lanes &= ~n;
  }
  function e0(t) {
    if (Us) {
      for (t = t.memoizedState; t !== null; ) {
        var e = t.queue;
        e !== null && (e.pending = null), t = t.next;
      }
      Us = !1;
    }
    pa = 0, re = Ht = pt = null, li = !1, uo = Gs = 0, ii = null;
  }
  function je() {
    var t = {
      memoizedState: null,
      baseState: null,
      baseQueue: null,
      queue: null,
      next: null
    };
    return re === null ? pt.memoizedState = re = t : re = re.next = t, re;
  }
  function oe() {
    if (Ht === null) {
      var t = pt.alternate;
      t = t !== null ? t.memoizedState : null;
    } else t = Ht.next;
    var e = re === null ? pt.memoizedState : re.next;
    if (e !== null)
      re = e, Ht = t;
    else {
      if (t === null)
        throw pt.alternate === null ? Error(o(467)) : Error(o(310));
      Ht = t, t = {
        memoizedState: Ht.memoizedState,
        baseState: Ht.baseState,
        baseQueue: Ht.baseQueue,
        queue: Ht.queue,
        next: null
      }, re === null ? pt.memoizedState = re = t : re = re.next = t;
    }
    return re;
  }
  function qs() {
    return { lastEffect: null, events: null, stores: null, memoCache: null };
  }
  function co(t) {
    var e = uo;
    return uo += 1, ii === null && (ii = []), t = _h(ii, t, e), e = pt, (re === null ? e.memoizedState : re.next) === null && (e = e.alternate, ot.H = e === null || e.memoizedState === null ? Sd : Td), t;
  }
  function Hs(t) {
    if (t !== null && typeof t == "object") {
      if (typeof t.then == "function") return co(t);
      if (t.$$typeof === X) return;
      if (t.$$typeof === tt) return Te(t);
    }
    throw Error(o(438, String(t)));
  }
  function n0(t) {
    var e = null, n = pt.updateQueue;
    if (n !== null && (e = n.memoCache), e == null) {
      var a = pt.alternate;
      a !== null && (a = a.updateQueue, a !== null && (a = a.memoCache, a != null && (e = {
        data: a.data.map(function(s) {
          return s.slice();
        }),
        index: 0
      })));
    }
    if (e == null && (e = { data: [], index: 0 }), n === null && (n = qs(), pt.updateQueue = n), n.memoCache = e, n = e.data[e.index], n === void 0)
      for (n = e.data[e.index] = Array(t), a = 0; a < t; a++)
        n[a] = Yn;
    return e.index++, n;
  }
  function ya(t, e) {
    return typeof e == "function" ? e(t) : e;
  }
  function Ls(t) {
    var e = oe();
    return a0(e, Ht, t);
  }
  function a0(t, e, n) {
    var a = t.queue;
    if (a === null) throw Error(o(311));
    a.lastRenderedReducer = n;
    var s = t.baseQueue, u = a.pending;
    if (u !== null) {
      if (s !== null) {
        var d = s.next;
        s.next = u.next, u.next = d;
      }
      e.baseQueue = s = u, a.pending = null;
    }
    if (u = t.baseState, s === null) t.memoizedState = u;
    else {
      e = s.next;
      var v = d = null, T = null, D = e, q = !1;
      do {
        var L = D.lane & -536870913;
        if (L !== D.lane ? (Mt & L) === L : (pa & L) === L) {
          var R = D.revertLane;
          if (R === 0)
            T !== null && (T = T.next = {
              lane: 0,
              revertLane: 0,
              gesture: null,
              action: D.action,
              hasEagerState: D.hasEagerState,
              eagerState: D.eagerState,
              next: null
            }), L === xl && (q = !0);
          else if ((pa & R) === R) {
            D = D.next, R === xl && (q = !0);
            continue;
          } else
            L = {
              lane: 0,
              revertLane: D.revertLane,
              gesture: null,
              action: D.action,
              hasEagerState: D.hasEagerState,
              eagerState: D.eagerState,
              next: null
            }, T === null ? (v = T = L, d = u) : T = T.next = L, pt.lanes |= R, Ka |= R;
          L = D.action, Tl && n(u, L), u = D.hasEagerState ? D.eagerState : n(u, L);
        } else
          R = {
            lane: L,
            revertLane: D.revertLane,
            gesture: D.gesture,
            action: D.action,
            hasEagerState: D.hasEagerState,
            eagerState: D.eagerState,
            next: null
          }, T === null ? (v = T = R, d = u) : T = T.next = R, pt.lanes |= L, Ka |= L;
        D = D.next;
      } while (D !== null && D !== e);
      if (T === null ? d = u : T.next = v, !en(u, t.memoizedState) && (ue = !0, q && (n = ei, n !== null)))
        throw n;
      t.memoizedState = u, t.baseState = d, t.baseQueue = T, a.lastRenderedState = u;
    }
    return s === null && (a.lanes = 0), [t.memoizedState, a.dispatch];
  }
  function l0(t) {
    var e = oe(), n = e.queue;
    if (n === null) throw Error(o(311));
    n.lastRenderedReducer = t;
    var a = n.dispatch, s = n.pending, u = e.memoizedState;
    if (s !== null) {
      n.pending = null;
      var d = s = s.next;
      do
        u = t(u, d.action), d = d.next;
      while (d !== s);
      en(u, e.memoizedState) || (ue = !0), e.memoizedState = u, e.baseQueue === null && (e.baseState = u), n.lastRenderedState = u;
    }
    return [u, a];
  }
  function Vh(t, e, n) {
    var a = pt, s = oe(), u = vt;
    if (u) {
      if (n === void 0) throw Error(o(407));
      n = n();
    } else n = e();
    var d = !en(
      (Ht || s).memoizedState,
      n
    );
    if (d && (s.memoizedState = n, ue = !0), s = s.queue, s0(Qh.bind(null, a, s, t), [
      t
    ]), t = s.getSnapshot !== e || d || re !== null && (re.memoizedState.tag & 1) !== 0, oi(
      t ? 9 : 8,
      { destroy: void 0 },
      Zh.bind(null, a, s, n, e),
      null
    ), t) {
      if (a.flags |= 2048, Vt === null) throw Error(o(349));
      u || (pa & 127) !== 0 || Xh(a, e, n);
    }
    return n;
  }
  function Xh(t, e, n) {
    t.flags |= 16384, t = { getSnapshot: e, value: n }, e = pt.updateQueue, e === null ? (e = qs(), pt.updateQueue = e, e.stores = [t]) : (n = e.stores, n === null ? e.stores = [t] : n.push(t));
  }
  function Zh(t, e, n, a) {
    e.value = n, e.getSnapshot = a, Kh(e) && Jh(t);
  }
  function Qh(t, e, n) {
    return n(function() {
      Kh(e) && Jh(t);
    });
  }
  function Kh(t) {
    var e = t.getSnapshot;
    t = t.value;
    try {
      var n = e();
      return !en(t, n);
    } catch {
      return !0;
    }
  }
  function Jh(t) {
    var e = dl(t, 2);
    e !== null && Qe(e, t, 2);
  }
  function i0(t) {
    var e = je();
    if (typeof t == "function") {
      var n = t;
      if (t = n(), Tl) {
        Ca(!0);
        try {
          n();
        } finally {
          Ca(!1);
        }
      }
    }
    return e.memoizedState = e.baseState = t, e.queue = {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: ya,
      lastRenderedState: t
    }, e;
  }
  function Fh(t, e, n, a) {
    return t.baseState = n, a0(
      t,
      Ht,
      typeof a == "function" ? a : ya
    );
  }
  function Sp(t, e, n, a, s) {
    if (Xs(t)) throw Error(o(485));
    if (t = e.action, t !== null) {
      var u = {
        payload: s,
        action: t,
        next: null,
        isTransition: !0,
        status: "pending",
        value: null,
        reason: null,
        listeners: [],
        then: function(d) {
          u.listeners.push(d);
        }
      };
      ot.T !== null ? n(!0) : u.isTransition = !1, a(u), n = e.pending, n === null ? (u.next = e.pending = u, Ih(e, u)) : (u.next = n.next, e.pending = n.next = u);
    }
  }
  function Ih(t, e) {
    var n = e.action, a = e.payload, s = t.state;
    if (e.isTransition) {
      var u = ot.T, d = {};
      d.types = u !== null ? u.types : null, ot.T = d;
      try {
        var v = n(s, a), T = ot.S;
        T !== null && T(d, v), Wh(t, e, v);
      } catch (D) {
        o0(t, e, D);
      } finally {
        u !== null && d.types !== null && (u.types = d.types), ot.T = u;
      }
    } else
      try {
        u = n(s, a), Wh(t, e, u);
      } catch (D) {
        o0(t, e, D);
      }
  }
  function Wh(t, e, n) {
    n !== null && typeof n == "object" && typeof n.then == "function" ? n.then(
      function(a) {
        $h(t, e, a);
      },
      function(a) {
        return o0(t, e, a);
      }
    ) : $h(t, e, n);
  }
  function $h(t, e, n) {
    e.status = "fulfilled", e.value = n, Ph(e), t.state = n, e = t.pending, e !== null && (n = e.next, n === e ? t.pending = null : (n = n.next, e.next = n, Ih(t, n)));
  }
  function o0(t, e, n) {
    var a = t.pending;
    if (t.pending = null, a !== null) {
      a = a.next;
      do
        e.status = "rejected", e.reason = n, Ph(e), e = e.next;
      while (e !== a);
    }
    t.action = null;
  }
  function Ph(t) {
    t = t.listeners;
    for (var e = 0; e < t.length; e++) (0, t[e])();
  }
  function td(t, e) {
    return e;
  }
  function ed(t, e) {
    if (vt) {
      var n = Vt.formState;
      if (n !== null) {
        t: {
          var a = pt;
          if (vt) {
            if (Qt) {
              e: {
                for (var s = Qt, u = vn; s.nodeType !== 8; ) {
                  if (!u) {
                    s = null;
                    break e;
                  }
                  if (s = bn(
                    s.nextSibling
                  ), s === null) {
                    s = null;
                    break e;
                  }
                }
                u = s.data, s = u === "F!" || u === "F" ? s : null;
              }
              if (s) {
                Qt = bn(
                  s.nextSibling
                ), a = s.data === "F!";
                break t;
              }
            }
            Ba(a);
          }
          a = !1;
        }
        a && (e = n[0]);
      }
    }
    return n = je(), n.memoizedState = n.baseState = e, a = {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: td,
      lastRenderedState: e
    }, n.queue = a, n = bd.bind(
      null,
      pt,
      a
    ), a.dispatch = n, a = i0(!1), u = h0.bind(
      null,
      pt,
      !1,
      a.queue
    ), a = je(), s = {
      state: e,
      dispatch: null,
      action: t,
      pending: null
    }, a.queue = s, n = Sp.bind(
      null,
      pt,
      s,
      u,
      n
    ), s.dispatch = n, a.memoizedState = t, [e, n, !1];
  }
  function nd(t) {
    var e = oe();
    return ad(e, Ht, t);
  }
  function ad(t, e, n) {
    if (e = a0(
      t,
      e,
      td
    )[0], t = Ls(ya)[0], typeof e == "object" && e !== null && typeof e.then == "function")
      try {
        var a = co(e);
      } catch (d) {
        throw d === ni ? Rs : d;
      }
    else a = e;
    e = oe();
    var s = e.queue, u = s.dispatch;
    return n !== e.memoizedState && (pt.flags |= 2048, oi(
      9,
      { destroy: void 0 },
      Tp.bind(null, s, n),
      null
    )), [a, u, t];
  }
  function Tp(t, e) {
    t.action = e;
  }
  function ld(t) {
    var e = oe(), n = Ht;
    if (n !== null)
      return ad(e, n, t);
    oe(), e = e.memoizedState, n = oe();
    var a = n.queue.dispatch;
    return n.memoizedState = t, [e, a, !1];
  }
  function oi(t, e, n, a) {
    return t = { tag: t, create: n, deps: a, inst: e, next: null }, e = pt.updateQueue, e === null && (e = qs(), pt.updateQueue = e), n = e.lastEffect, n === null ? e.lastEffect = t.next = t : (a = n.next, n.next = t, t.next = a, e.lastEffect = t), t;
  }
  function id() {
    return oe().memoizedState;
  }
  function Ys(t, e, n, a) {
    var s = je();
    pt.flags |= t, s.memoizedState = oi(
      1 | e,
      { destroy: void 0 },
      n,
      a === void 0 ? null : a
    );
  }
  function Vs(t, e, n, a) {
    var s = oe();
    a = a === void 0 ? null : a;
    var u = s.memoizedState.inst;
    Ht !== null && a !== null && Wu(a, Ht.memoizedState.deps) ? s.memoizedState = oi(e, u, n, a) : (pt.flags |= t, s.memoizedState = oi(
      1 | e,
      u,
      n,
      a
    ));
  }
  function od(t, e) {
    Ys(8390656, 8, t, e);
  }
  function s0(t, e) {
    Vs(2048, 8, t, e);
  }
  function Ep(t) {
    pt.flags |= 4;
    var e = pt.updateQueue;
    if (e === null)
      e = qs(), pt.updateQueue = e, e.events = [t];
    else {
      var n = e.events;
      n === null ? e.events = [t] : n.push(t);
    }
  }
  function sd(t) {
    var e = oe().memoizedState;
    return Ep({ ref: e, nextImpl: t }), function() {
      if ((Rt & 2) !== 0) throw Error(o(440));
      return e.impl.apply(void 0, arguments);
    };
  }
  function rd(t, e) {
    return Vs(4, 2, t, e);
  }
  function ud(t, e) {
    return Vs(4, 4, t, e);
  }
  function cd(t, e) {
    if (typeof e == "function") {
      t = t();
      var n = e(t);
      return function() {
        typeof n == "function" ? n() : e(null);
      };
    }
    if (e != null)
      return t = t(), e.current = t, function() {
        e.current = null;
      };
  }
  function fd(t, e, n) {
    n = n != null ? n.concat([t]) : null, Vs(4, 4, cd.bind(null, e, t), n);
  }
  function r0() {
  }
  function hd(t, e) {
    var n = oe();
    e = e === void 0 ? null : e;
    var a = n.memoizedState;
    return e !== null && Wu(e, a[1]) ? a[0] : (n.memoizedState = [t, e], t);
  }
  function dd(t, e) {
    var n = oe();
    e = e === void 0 ? null : e;
    var a = n.memoizedState;
    if (e !== null && Wu(e, a[1]))
      return a[0];
    if (a = t(), Tl) {
      Ca(!0);
      try {
        t();
      } finally {
        Ca(!1);
      }
    }
    return n.memoizedState = [a, e], a;
  }
  function u0(t, e, n) {
    return n === void 0 || (pa & 1073741824) !== 0 && (Mt & 261930) === 0 ? t.memoizedState = e : (t.memoizedState = n, t = S1(), pt.lanes |= t, Ka |= t, n);
  }
  function md(t, e, n, a) {
    return en(n, e) ? n : La.current !== null ? (t = u0(t, n, a), en(t, e) || (ue = !0), t) : (pa & 106) === 0 || (pa & 1073741824) !== 0 && (Mt & 261930) === 0 ? (ue = !0, t.memoizedState = n) : (t = S1(), pt.lanes |= t, Ka |= t, e);
  }
  function gd(t, e, n, a, s) {
    var u = dt.p;
    dt.p = u !== 0 && 8 > u ? u : 8;
    var d = ot.T, v = {};
    v.types = d !== null ? d.types : null, ot.T = v, h0(t, !1, e, n);
    try {
      var T = s(), D = ot.S;
      if (D !== null && D(v, T), T !== null && typeof T == "object" && typeof T.then == "function") {
        var q = bp(
          T,
          a
        );
        fo(
          t,
          e,
          q,
          sn(t)
        );
      } else
        fo(
          t,
          e,
          a,
          sn(t)
        );
    } catch (L) {
      fo(
        t,
        e,
        { then: function() {
        }, status: "rejected", reason: L },
        sn()
      );
    } finally {
      dt.p = u, d !== null && v.types !== null && (d.types = v.types), ot.T = d;
    }
  }
  function Ap() {
  }
  function c0(t, e, n, a) {
    if (t.tag !== 5) throw Error(o(476));
    var s = pd(t).queue;
    gd(
      t,
      s,
      e,
      oa,
      n === null ? Ap : function() {
        return yd(t), n(a);
      }
    );
  }
  function pd(t) {
    var e = t.memoizedState;
    if (e !== null) return e;
    e = {
      memoizedState: oa,
      baseState: oa,
      baseQueue: null,
      queue: {
        pending: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: ya,
        lastRenderedState: oa
      },
      next: null
    };
    var n = {};
    return e.next = {
      memoizedState: n,
      baseState: n,
      baseQueue: null,
      queue: {
        pending: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: ya,
        lastRenderedState: n
      },
      next: null
    }, t.memoizedState = e, t = t.alternate, t !== null && (t.memoizedState = e), e;
  }
  function yd(t) {
    var e = pd(t);
    e.next === null && (e = t.alternate.memoizedState), fo(
      t,
      e.next.queue,
      {},
      sn()
    );
  }
  function f0() {
    return Te(Ei);
  }
  function vd() {
    return oe().memoizedState;
  }
  function xd() {
    return oe().memoizedState;
  }
  function Op(t) {
    for (var e = t.return; e !== null; ) {
      switch (e.tag) {
        case 24:
        case 3:
          var n = sn();
          t = qa(n);
          var a = Ha(e, t, n);
          a !== null && (Qe(a, e, n), io(a, e, n)), e = { cache: qu() }, t.payload = e;
          return;
      }
      e = e.return;
    }
  }
  function Np(t, e, n) {
    var a = sn();
    n = {
      lane: a,
      revertLane: 0,
      gesture: null,
      action: n,
      hasEagerState: !1,
      eagerState: null,
      next: null
    }, Xs(t) ? wd(e, n) : (n = Cu(t, e, n, a), n !== null && (Qe(n, t, a), Md(n, e, a)));
  }
  function bd(t, e, n) {
    var a = sn();
    fo(t, e, n, a);
  }
  function fo(t, e, n, a) {
    var s = {
      lane: a,
      revertLane: 0,
      gesture: null,
      action: n,
      hasEagerState: !1,
      eagerState: null,
      next: null
    };
    if (Xs(t)) wd(e, s);
    else {
      var u = t.alternate;
      if (t.lanes === 0 && (u === null || u.lanes === 0) && (u = e.lastRenderedReducer, u !== null))
        try {
          var d = e.lastRenderedState, v = u(d, n);
          if (s.hasEagerState = !0, s.eagerState = v, en(v, d))
            return ws(t, e, s, 0), Vt === null && bs(), !1;
        } catch {
        } finally {
        }
      if (n = Cu(t, e, s, a), n !== null)
        return Qe(n, t, a), Md(n, e, a), !0;
    }
    return !1;
  }
  function h0(t, e, n, a) {
    if (a = {
      lane: 2,
      revertLane: nc(),
      gesture: null,
      action: a,
      hasEagerState: !1,
      eagerState: null,
      next: null
    }, Xs(t)) {
      if (e) throw Error(o(479));
    } else
      e = Cu(
        t,
        n,
        a,
        2
      ), e !== null && Qe(e, t, 2);
  }
  function Xs(t) {
    var e = t.alternate;
    return t === pt || e !== null && e === pt;
  }
  function wd(t, e) {
    li = Us = !0;
    var n = t.pending;
    n === null ? e.next = e : (e.next = n.next, n.next = e), t.pending = e;
  }
  function Md(t, e, n) {
    if ((n & 4194048) !== 0) {
      var a = e.lanes;
      a &= t.pendingLanes, n |= a, e.lanes = n, Sf(t, n);
    }
  }
  var Zs = {
    readContext: Te,
    use: Hs,
    useCallback: ae,
    useContext: ae,
    useEffect: ae,
    useImperativeHandle: ae,
    useLayoutEffect: ae,
    useInsertionEffect: ae,
    useMemo: ae,
    useReducer: ae,
    useRef: ae,
    useState: ae,
    useDebugValue: ae,
    useDeferredValue: ae,
    useTransition: ae,
    useSyncExternalStore: ae,
    useId: ae,
    useHostTransitionStatus: ae,
    useFormState: ae,
    useActionState: ae,
    useOptimistic: ae,
    useMemoCache: ae,
    useCacheRefresh: ae,
    useEffectEvent: ae
  }, Sd = {
    readContext: Te,
    use: Hs,
    useCallback: function(t, e) {
      return je().memoizedState = [
        t,
        e === void 0 ? null : e
      ], t;
    },
    useContext: Te,
    useEffect: od,
    useImperativeHandle: function(t, e, n) {
      n = n != null ? n.concat([t]) : null, Ys(
        4194308,
        4,
        cd.bind(null, e, t),
        n
      );
    },
    useLayoutEffect: function(t, e) {
      return Ys(4194308, 4, t, e);
    },
    useInsertionEffect: function(t, e) {
      Ys(4, 2, t, e);
    },
    useMemo: function(t, e) {
      var n = je();
      e = e === void 0 ? null : e;
      var a = t();
      if (Tl) {
        Ca(!0);
        try {
          t();
        } finally {
          Ca(!1);
        }
      }
      return n.memoizedState = [a, e], a;
    },
    useReducer: function(t, e, n) {
      var a = je();
      if (n !== void 0) {
        var s = n(e);
        if (Tl) {
          Ca(!0);
          try {
            n(e);
          } finally {
            Ca(!1);
          }
        }
      } else s = e;
      return a.memoizedState = a.baseState = s, t = {
        pending: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: t,
        lastRenderedState: s
      }, a.queue = t, t = t.dispatch = Np.bind(
        null,
        pt,
        t
      ), [a.memoizedState, t];
    },
    useRef: function(t) {
      var e = je();
      return t = { current: t }, e.memoizedState = t;
    },
    useState: function(t) {
      t = i0(t);
      var e = t.queue, n = bd.bind(null, pt, e);
      return e.dispatch = n, [t.memoizedState, n];
    },
    useDebugValue: r0,
    useDeferredValue: function(t, e) {
      var n = je();
      return u0(n, t, e);
    },
    useTransition: function() {
      var t = i0(!1);
      return t = gd.bind(
        null,
        pt,
        t.queue,
        !0,
        !1
      ), je().memoizedState = t, [!1, t];
    },
    useSyncExternalStore: function(t, e, n) {
      var a = pt, s = je();
      if (vt) {
        if (n === void 0)
          throw Error(o(407));
        n = n();
      } else {
        if (n = e(), Vt === null)
          throw Error(o(349));
        (Mt & 127) !== 0 || Xh(a, e, n);
      }
      s.memoizedState = n;
      var u = { value: n, getSnapshot: e };
      return s.queue = u, od(Qh.bind(null, a, u, t), [
        t
      ]), a.flags |= 2048, oi(
        9,
        { destroy: void 0 },
        Zh.bind(
          null,
          a,
          u,
          n,
          e
        ),
        null
      ), n;
    },
    useId: function() {
      var t = je(), e = Vt.identifierPrefix;
      if (vt) {
        var n = Kn, a = Qn;
        n = (a & ~(1 << 32 - Pe(a) - 1)).toString(32) + n, e = "_" + e + "R_" + n, n = Gs++, 0 < n && (e += "H" + n.toString(32)), e += "_";
      } else
        n = wp++, e = "_" + e + "r_" + n.toString(32) + "_";
      return t.memoizedState = e;
    },
    useHostTransitionStatus: f0,
    useFormState: ed,
    useActionState: ed,
    useOptimistic: function(t) {
      var e = je();
      e.memoizedState = e.baseState = t;
      var n = {
        pending: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: null,
        lastRenderedState: null
      };
      return e.queue = n, e = h0.bind(
        null,
        pt,
        !0,
        n
      ), n.dispatch = e, [t, e];
    },
    useMemoCache: n0,
    useCacheRefresh: function() {
      return je().memoizedState = Op.bind(
        null,
        pt
      );
    },
    useEffectEvent: function(t) {
      var e = je(), n = { impl: t };
      return e.memoizedState = n, function() {
        if ((Rt & 2) !== 0)
          throw Error(o(440));
        return n.impl.apply(void 0, arguments);
      };
    }
  }, Td = {
    readContext: Te,
    use: Hs,
    useCallback: hd,
    useContext: Te,
    useEffect: s0,
    useImperativeHandle: fd,
    useInsertionEffect: rd,
    useLayoutEffect: ud,
    useMemo: dd,
    useReducer: Ls,
    useRef: id,
    useState: function() {
      return Ls(ya);
    },
    useDebugValue: r0,
    useDeferredValue: function(t, e) {
      var n = oe();
      return md(
        n,
        Ht.memoizedState,
        t,
        e
      );
    },
    useTransition: function() {
      var t = Ls(ya)[0], e = oe().memoizedState;
      return [
        typeof t == "boolean" ? t : co(t),
        e
      ];
    },
    useSyncExternalStore: Vh,
    useId: vd,
    useHostTransitionStatus: f0,
    useFormState: nd,
    useActionState: nd,
    useOptimistic: function(t, e) {
      var n = oe();
      return Fh(n, Ht, t, e);
    },
    useMemoCache: n0,
    useCacheRefresh: xd,
    useEffectEvent: sd
  }, zp = {
    readContext: Te,
    use: Hs,
    useCallback: hd,
    useContext: Te,
    useEffect: s0,
    useImperativeHandle: fd,
    useInsertionEffect: rd,
    useLayoutEffect: ud,
    useMemo: dd,
    useReducer: l0,
    useRef: id,
    useState: function() {
      return l0(ya);
    },
    useDebugValue: r0,
    useDeferredValue: function(t, e) {
      var n = oe();
      return Ht === null ? u0(n, t, e) : md(
        n,
        Ht.memoizedState,
        t,
        e
      );
    },
    useTransition: function() {
      var t = l0(ya)[0], e = oe().memoizedState;
      return [
        typeof t == "boolean" ? t : co(t),
        e
      ];
    },
    useSyncExternalStore: Vh,
    useId: vd,
    useHostTransitionStatus: f0,
    useFormState: ld,
    useActionState: ld,
    useOptimistic: function(t, e) {
      var n = oe();
      return Ht !== null ? Fh(n, Ht, t, e) : (n.baseState = t, [t, n.queue.dispatch]);
    },
    useMemoCache: n0,
    useCacheRefresh: xd,
    useEffectEvent: sd
  };
  function d0(t, e, n, a) {
    e = t.memoizedState, n = n(a, e), n = n == null ? e : Y({}, e, n), t.memoizedState = n, t.lanes === 0 && (t.updateQueue.baseState = n);
  }
  var m0 = {
    enqueueSetState: function(t, e, n) {
      t = t._reactInternals;
      var a = sn(), s = qa(a);
      s.payload = e, n != null && (s.callback = n), e = Ha(t, s, a), e !== null && (Qe(e, t, a), io(e, t, a));
    },
    enqueueReplaceState: function(t, e, n) {
      t = t._reactInternals;
      var a = sn(), s = qa(a);
      s.tag = 1, s.payload = e, n != null && (s.callback = n), e = Ha(t, s, a), e !== null && (Qe(e, t, a), io(e, t, a));
    },
    enqueueForceUpdate: function(t, e) {
      t = t._reactInternals;
      var n = sn(), a = qa(n);
      a.tag = 2, e != null && (a.callback = e), e = Ha(t, a, n), e !== null && (Qe(e, t, n), io(e, t, n));
    }
  };
  function Ed(t, e, n, a, s, u, d) {
    return t = t.stateNode, typeof t.shouldComponentUpdate == "function" ? t.shouldComponentUpdate(a, u, d) : e.prototype && e.prototype.isPureReactComponent ? !Wi(n, a) || !Wi(s, u) : !0;
  }
  function Ad(t, e, n, a) {
    t = e.state, typeof e.componentWillReceiveProps == "function" && e.componentWillReceiveProps(n, a), typeof e.UNSAFE_componentWillReceiveProps == "function" && e.UNSAFE_componentWillReceiveProps(n, a), e.state !== t && m0.enqueueReplaceState(e, e.state, null);
  }
  function El(t, e) {
    var n = e;
    if ("ref" in e) {
      n = {};
      for (var a in e)
        a !== "ref" && (n[a] = e[a]);
    }
    if (t = t.defaultProps) {
      n === e && (n = Y({}, n));
      for (var s in t)
        n[s] === void 0 && (n[s] = t[s]);
    }
    return n;
  }
  function Od(t) {
    xs(t);
  }
  function Nd(t) {
    console.error(t);
  }
  function zd(t) {
    xs(t);
  }
  function Qs(t, e) {
    try {
      var n = t.onUncaughtError;
      n(e.value, { componentStack: e.stack });
    } catch (a) {
      setTimeout(function() {
        throw a;
      });
    }
  }
  function Cd(t, e, n) {
    try {
      var a = t.onCaughtError;
      a(n.value, {
        componentStack: n.stack,
        errorBoundary: e.tag === 1 ? e.stateNode : null
      });
    } catch (s) {
      setTimeout(function() {
        throw s;
      });
    }
  }
  function g0(t, e, n) {
    return n = qa(n), n.tag = 3, n.payload = { element: null }, n.callback = function() {
      Qs(t, e);
    }, n;
  }
  function Rd(t) {
    return t = qa(t), t.tag = 3, t;
  }
  function _d(t, e, n, a) {
    var s = n.type.getDerivedStateFromError;
    if (typeof s == "function") {
      var u = a.value;
      t.payload = function() {
        return s(u);
      }, t.callback = function() {
        Cd(e, n, a);
      };
    }
    var d = n.stateNode;
    d !== null && typeof d.componentDidCatch == "function" && (t.callback = function() {
      Cd(e, n, a), typeof s != "function" && (Ja === null ? Ja = /* @__PURE__ */ new Set([this]) : Ja.add(this));
      var v = a.stack;
      this.componentDidCatch(a.value, {
        componentStack: v !== null ? v : ""
      });
    });
  }
  function Cp(t, e, n, a, s) {
    if (n.flags |= 32768, a !== null && typeof a == "object" && typeof a.then == "function") {
      if (e = n.alternate, e !== null && yl(
        e,
        n,
        s,
        !0
      ), n = Ee.current, n !== null) {
        switch (n.tag) {
          case 31:
          case 13:
          case 19:
            return _e === null ? dr() : n.alternate === null && le === 0 && (le = 3), n.flags &= -257, n.flags |= 65536, n.lanes = s, a === _s ? n.flags |= 16384 : (e = n.updateQueue, e === null ? n.updateQueue = /* @__PURE__ */ new Set([a]) : e.add(a), P0(t, a, s)), !1;
          case 22:
            return n.flags |= 65536, a === _s ? n.flags |= 16384 : (e = n.updateQueue, e === null ? (e = {
              transitions: null,
              markerInstances: null,
              retryQueue: /* @__PURE__ */ new Set([a])
            }, n.updateQueue = e) : (n = e.retryQueue, n === null ? e.retryQueue = /* @__PURE__ */ new Set([a]) : n.add(a)), P0(t, a, s)), !1;
        }
        throw Error(o(435, n.tag));
      }
      return P0(t, a, s), dr(), !1;
    }
    if (vt)
      return e = Ee.current, e !== null ? ((e.flags & 65536) === 0 && (e.flags |= 256), e.flags |= 65536, e.lanes = s, a !== Bu && (t = Error(o(422), { cause: a }), to(gn(t, n)))) : (a !== Bu && (e = Error(o(423), {
        cause: a
      }), to(
        gn(e, n)
      )), t = t.current.alternate, t.flags |= 65536, s &= -s, t.lanes |= s, a = gn(a, n), s = g0(
        t.stateNode,
        a,
        s
      ), Zu(t, s), le !== 4 && (le = 2)), !1;
    var u = Error(o(520), { cause: a });
    if (u = gn(u, n), bo === null ? bo = [u] : bo.push(u), le !== 4 && (le = 2), e === null) return !0;
    a = gn(a, n), n = e;
    do {
      switch (n.tag) {
        case 3:
          return n.flags |= 65536, t = s & -s, n.lanes |= t, t = g0(n.stateNode, a, t), Zu(n, t), !1;
        case 1:
          if (e = n.type, u = n.stateNode, (n.flags & 128) === 0 && (typeof e.getDerivedStateFromError == "function" || u !== null && typeof u.componentDidCatch == "function" && (Ja === null || !Ja.has(u))))
            return n.flags |= 65536, s &= -s, n.lanes |= s, s = Rd(s), _d(
              s,
              t,
              n,
              a
            ), Zu(n, s), !1;
          break;
        case 22:
          if (n.memoizedState !== null)
            return n.flags |= 65536, !1;
      }
      n = n.return;
    } while (n !== null);
    return !1;
  }
  var p0 = Error(o(461)), ue = !1;
  function me(t, e, n, a) {
    e.child = t === null ? jh(e, null, n, a) : Sl(
      e,
      t.child,
      n,
      a
    );
  }
  function Dd(t, e, n, a, s) {
    n = n.render;
    var u = e.ref;
    if ("ref" in a) {
      var d = {};
      for (var v in a)
        v !== "ref" && (d[v] = a[v]);
    } else d = a;
    return vl(e), a = $u(
      t,
      e,
      n,
      d,
      u,
      s
    ), v = Pu(), t !== null && !ue ? (t0(t, e, s), va(t, e, s)) : (vt && v && Es(e), e.flags |= 1, me(t, e, a, s), e.child);
  }
  function kd(t, e, n, a, s) {
    if (t === null) {
      var u = n.type;
      return typeof u == "function" && !Ru(u) && u.defaultProps === void 0 && n.compare === null ? (e.tag = 15, e.type = u, Bd(
        t,
        e,
        u,
        a,
        s
      )) : (t = Ss(
        n.type,
        null,
        a,
        e,
        e.mode,
        s
      ), t.ref = e.ref, t.return = e, e.child = t);
    }
    if (u = t.child, !T0(t, s)) {
      var d = u.memoizedProps;
      if (n = n.compare, n = n !== null ? n : Wi, n(d, a) && t.ref === e.ref)
        return va(t, e, s);
    }
    return e.flags |= 1, t = ha(u, a), t.ref = e.ref, t.return = e, e.child = t;
  }
  function Bd(t, e, n, a, s) {
    if (t !== null) {
      var u = t.memoizedProps;
      if (Wi(u, a) && t.ref === e.ref)
        if (ue = !1, e.pendingProps = a = u, T0(t, s))
          (t.flags & 131072) !== 0 && (ue = !0);
        else
          return e.lanes = t.lanes, va(t, e, s);
    }
    return y0(
      t,
      e,
      n,
      a,
      s
    );
  }
  function jd(t, e, n, a) {
    var s = a.children, u = t !== null ? t.memoizedState : null;
    if (t === null && e.stateNode === null && (e.stateNode = {
      _visibility: 1,
      _pendingMarkers: null,
      _retryCache: null,
      _transitions: null
    }), a.mode === "hidden") {
      if ((e.flags & 128) !== 0) {
        if (u = u !== null ? u.baseLanes | n : n, t !== null) {
          for (a = e.child = t.child, s = 0; a !== null; )
            s = s | a.lanes | a.childLanes, a = a.sibling;
          a = s & ~u;
        } else a = 0, e.child = null;
        return Ud(
          t,
          e,
          u,
          n,
          a
        );
      }
      if ((n & 536870912) !== 0)
        e.memoizedState = { baseLanes: 0, cachePool: null }, t !== null && Cs(
          e,
          u !== null ? u.cachePool : null
        ), u !== null ? qh(e, u) : Ku(), Hh(e);
      else
        return a = e.lanes = 536870912, Ud(
          t,
          e,
          u !== null ? u.baseLanes | n : n,
          n,
          a
        );
    } else
      u !== null ? (Cs(e, u.cachePool), qh(e, u), Va(), e.memoizedState = null) : (t !== null && Cs(e, null), Ku(), Va());
    return me(t, e, s, n), e.child;
  }
  function ho(t, e) {
    return t !== null && t.tag === 22 || e.stateNode !== null || (e.stateNode = {
      _visibility: 1,
      _pendingMarkers: null,
      _retryCache: null,
      _transitions: null
    }), e.sibling;
  }
  function Ud(t, e, n, a, s) {
    var u = Lu();
    return u = u === null ? null : { parent: se._currentValue, pool: u }, e.memoizedState = {
      baseLanes: n,
      cachePool: u
    }, t !== null && Cs(e, null), Ku(), Hh(e), t !== null && yl(t, e, a, !0), e.childLanes = s, null;
  }
  function Ks(t, e) {
    return e = Js(
      { mode: e.mode, children: e.children },
      t.mode
    ), e.ref = t.ref, t.child = e, e.return = t, e;
  }
  function Gd(t, e, n) {
    return Sl(e, t.child, null, n), t = Ks(e, e.pendingProps), t.flags |= 2, nn(e), e.memoizedState = null, t;
  }
  function Rp(t, e, n) {
    var a = e.pendingProps, s = (e.flags & 128) !== 0;
    if (e.flags &= -129, t === null) {
      if (vt) {
        if (a.mode === "hidden")
          return t = Ks(e, a), e.lanes = 536870912, t.memoizedState = { baseLanes: 0, cachePool: null }, ho(null, t);
        if (Fu(e), (t = Qt) ? (t = c2(
          t,
          vn
        ), t = t !== null && t.data === "&" ? t : null, t !== null && (e.memoizedState = {
          dehydrated: t,
          treeContext: Da !== null ? { id: Qn, overflow: Kn } : null,
          retryLane: 536870912,
          hydrationErrors: null
        }, n = wh(t), n.return = e, e.child = n, xe = e, Qt = null)) : t = null, t === null) throw Ba(e);
        return e.lanes = 536870912, null;
      }
      return Ks(e, a);
    }
    var u = t.memoizedState;
    if (u !== null) {
      var d = u.dehydrated;
      if (Fu(e), s)
        if (e.flags & 256)
          e.flags &= -257, e = Gd(
            t,
            e,
            n
          );
        else if (e.memoizedState !== null)
          e.child = t.child, e.flags |= 128, e = null;
        else throw Error(o(558));
      else if (ue || yl(t, e, n, !1), s = (n & t.childLanes) !== 0, ue || s) {
        if (La.current === null) {
          if (a = Vt, a !== null && (d = Tf(a, n), d !== 0 && d !== u.retryLane))
            throw u.retryLane = d, dl(t, d), Qe(a, t, d), p0;
          dr();
        }
        e = Gd(
          t,
          e,
          n
        );
      } else
        t = u.treeContext, Qt = bn(d.nextSibling), xe = e, vt = !0, ka = null, vn = !1, t !== null && Th(e, t), e = Ks(e, a), e.flags |= 134221824;
      return e;
    }
    return t = ha(t.child, {
      mode: a.mode,
      children: a.children
    }), t.ref = e.ref, e.child = t, t.return = e, t;
  }
  function si(t, e) {
    var n = e.ref;
    if (n === null)
      t !== null && t.ref !== null && (e.flags |= 4194816);
    else {
      if (typeof n != "function" && typeof n != "object")
        throw Error(o(284));
      (t === null || t.ref !== n) && (e.flags |= 4194816);
    }
  }
  function y0(t, e, n, a, s) {
    return vl(e), n = $u(
      t,
      e,
      n,
      a,
      void 0,
      s
    ), a = Pu(), t !== null && !ue ? (t0(t, e, s), va(t, e, s)) : (vt && a && Es(e), e.flags |= 1, me(t, e, n, s), e.child);
  }
  function qd(t, e, n, a, s, u) {
    return vl(e), e.updateQueue = null, n = Yh(
      e,
      a,
      n,
      s
    ), Lh(t), a = Pu(), t !== null && !ue ? (t0(t, e, u), va(t, e, u)) : (vt && a && Es(e), e.flags |= 1, me(t, e, n, u), e.child);
  }
  function Hd(t, e, n, a, s) {
    if (vl(e), e.stateNode === null) {
      var u = Wl, d = n.contextType;
      typeof d == "object" && d !== null && (u = Te(d)), u = new n(a, u), e.memoizedState = u.state !== null && u.state !== void 0 ? u.state : null, u.updater = m0, e.stateNode = u, u._reactInternals = e, u = e.stateNode, u.props = a, u.state = e.memoizedState, u.refs = {}, Vu(e), d = n.contextType, u.context = typeof d == "object" && d !== null ? Te(d) : Wl, u.state = e.memoizedState, d = n.getDerivedStateFromProps, typeof d == "function" && (d0(
        e,
        n,
        d,
        a
      ), u.state = e.memoizedState), typeof n.getDerivedStateFromProps == "function" || typeof u.getSnapshotBeforeUpdate == "function" || typeof u.UNSAFE_componentWillMount != "function" && typeof u.componentWillMount != "function" || (d = u.state, typeof u.componentWillMount == "function" && u.componentWillMount(), typeof u.UNSAFE_componentWillMount == "function" && u.UNSAFE_componentWillMount(), d !== u.state && m0.enqueueReplaceState(u, u.state, null), so(e, a, u, s), oo(), u.state = e.memoizedState), typeof u.componentDidMount == "function" && (e.flags |= 4194308), a = !0;
    } else if (t === null) {
      u = e.stateNode;
      var v = e.memoizedProps, T = El(n, v);
      u.props = T;
      var D = u.context, q = n.contextType;
      d = Wl, typeof q == "object" && q !== null && (d = Te(q));
      var L = n.getDerivedStateFromProps;
      q = typeof L == "function" || typeof u.getSnapshotBeforeUpdate == "function", v = e.pendingProps !== v, q || typeof u.UNSAFE_componentWillReceiveProps != "function" && typeof u.componentWillReceiveProps != "function" || (v || D !== d) && Ad(
        e,
        u,
        a,
        d
      ), Ga = !1;
      var R = e.memoizedState;
      u.state = R, so(e, a, u, s), oo(), D = e.memoizedState, v || R !== D || Ga ? (typeof L == "function" && (d0(
        e,
        n,
        L,
        a
      ), D = e.memoizedState), (T = Ga || Ed(
        e,
        n,
        T,
        a,
        R,
        D,
        d
      )) ? (q || typeof u.UNSAFE_componentWillMount != "function" && typeof u.componentWillMount != "function" || (typeof u.componentWillMount == "function" && u.componentWillMount(), typeof u.UNSAFE_componentWillMount == "function" && u.UNSAFE_componentWillMount()), typeof u.componentDidMount == "function" && (e.flags |= 4194308)) : (typeof u.componentDidMount == "function" && (e.flags |= 4194308), e.memoizedProps = a, e.memoizedState = D), u.props = a, u.state = D, u.context = d, a = T) : (typeof u.componentDidMount == "function" && (e.flags |= 4194308), a = !1);
    } else {
      u = e.stateNode, Xu(t, e), d = e.memoizedProps, q = El(n, d), u.props = q, L = e.pendingProps, R = u.context, D = n.contextType, T = Wl, typeof D == "object" && D !== null && (T = Te(D)), v = n.getDerivedStateFromProps, (D = typeof v == "function" || typeof u.getSnapshotBeforeUpdate == "function") || typeof u.UNSAFE_componentWillReceiveProps != "function" && typeof u.componentWillReceiveProps != "function" || (d !== L || R !== T) && Ad(
        e,
        u,
        a,
        T
      ), Ga = !1, R = e.memoizedState, u.state = R, so(e, a, u, s), oo();
      var G = e.memoizedState;
      d !== L || R !== G || Ga || t !== null && t.dependencies !== null && Ns(t.dependencies) ? (typeof v == "function" && (d0(
        e,
        n,
        v,
        a
      ), G = e.memoizedState), (q = Ga || Ed(
        e,
        n,
        q,
        a,
        R,
        G,
        T
      ) || t !== null && t.dependencies !== null && Ns(t.dependencies)) ? (D || typeof u.UNSAFE_componentWillUpdate != "function" && typeof u.componentWillUpdate != "function" || (typeof u.componentWillUpdate == "function" && u.componentWillUpdate(a, G, T), typeof u.UNSAFE_componentWillUpdate == "function" && u.UNSAFE_componentWillUpdate(
        a,
        G,
        T
      )), typeof u.componentDidUpdate == "function" && (e.flags |= 4), typeof u.getSnapshotBeforeUpdate == "function" && (e.flags |= 1024)) : (typeof u.componentDidUpdate != "function" || d === t.memoizedProps && R === t.memoizedState || (e.flags |= 4), typeof u.getSnapshotBeforeUpdate != "function" || d === t.memoizedProps && R === t.memoizedState || (e.flags |= 1024), e.memoizedProps = a, e.memoizedState = G), u.props = a, u.state = G, u.context = T, a = q) : (typeof u.componentDidUpdate != "function" || d === t.memoizedProps && R === t.memoizedState || (e.flags |= 4), typeof u.getSnapshotBeforeUpdate != "function" || d === t.memoizedProps && R === t.memoizedState || (e.flags |= 1024), a = !1);
    }
    return u = a, si(t, e), a = (e.flags & 128) !== 0, u || a ? (u = e.stateNode, n = a && typeof n.getDerivedStateFromError != "function" ? null : u.render(), e.flags |= 1, t !== null && a ? (e.child = Sl(
      e,
      t.child,
      null,
      s
    ), e.child = Sl(
      e,
      null,
      n,
      s
    )) : me(t, e, n, s), e.memoizedState = u.state, t = e.child) : t = va(
      t,
      e,
      s
    ), t;
  }
  function Ld(t, e, n, a) {
    return gl(), e.flags |= 256, me(t, e, n, a), e.child;
  }
  var v0 = {
    dehydrated: null,
    treeContext: null,
    retryLane: 0,
    hydrationErrors: null
  };
  function x0(t) {
    return { baseLanes: t, cachePool: Ch() };
  }
  function b0(t, e, n) {
    return t = t !== null ? t.childLanes & ~n : 0, e && (t |= on), t;
  }
  function Yd(t, e, n) {
    var a = e.pendingProps, s = !1, u = (e.flags & 128) !== 0, d;
    if ((d = u) || (d = t !== null && t.memoizedState === null ? !1 : (Ae.current & 2) !== 0), d && (s = !0, e.flags &= -129), d = (e.flags & 32) !== 0, e.flags &= -33, t === null) {
      if (vt) {
        if (s ? Ya(e) : Va(), (t = Qt) ? (t = c2(
          t,
          vn
        ), t = t !== null && t.data !== "&" ? t : null, t !== null && (e.memoizedState = {
          dehydrated: t,
          treeContext: Da !== null ? { id: Qn, overflow: Kn } : null,
          retryLane: 536870912,
          hydrationErrors: null
        }, n = wh(t), n.return = e, e.child = n, xe = e, Qt = null)) : t = null, t === null) throw Ba(e);
        return xc(t) ? e.lanes = 32 : e.lanes = 536870912, null;
      }
      return u = a.children, a = a.fallback, s ? (Va(), s = e.mode, u = Js(
        { mode: "hidden", children: u },
        s
      ), a = ml(
        a,
        s,
        n,
        null
      ), u.return = e, a.return = e, u.sibling = a, e.child = u, a = e.child, a.memoizedState = x0(n), a.childLanes = b0(
        t,
        d,
        n
      ), e.memoizedState = v0, ho(null, a)) : (Ya(e), w0(e, u));
    }
    var v = t.memoizedState;
    if (v !== null) {
      var T = v.dehydrated;
      if (T !== null)
        return _p(
          t,
          e,
          u,
          d,
          a,
          T,
          v,
          n
        );
    }
    return s ? (Va(), s = a.fallback, u = e.mode, v = t.child, T = v.sibling, a = ha(v, {
      mode: "hidden",
      children: a.children
    }), a.subtreeFlags = v.subtreeFlags & 1206910976, T !== null ? s = ha(T, s) : (s = ml(
      s,
      u,
      n,
      null
    ), s.flags |= 2), s.return = e, a.return = e, a.sibling = s, e.child = a, ho(null, a), a = e.child, s = t.child.memoizedState, s === null ? s = x0(n) : (u = s.cachePool, u !== null ? (v = se._currentValue, u = u.parent !== v ? { parent: v, pool: v } : u) : u = Ch(), s = {
      baseLanes: s.baseLanes | n,
      cachePool: u
    }), a.memoizedState = s, a.childLanes = b0(
      t,
      d,
      n
    ), e.memoizedState = v0, ho(t.child, a)) : (Ya(e), n = t.child, t = n.sibling, n = ha(n, {
      mode: "visible",
      children: a.children
    }), n.return = e, n.sibling = null, t !== null && (d = e.deletions, d === null ? (e.deletions = [t], e.flags |= 16) : d.push(t)), e.child = n, e.memoizedState = null, n);
  }
  function w0(t, e) {
    return e = Js(
      { mode: "visible", children: e },
      t.mode
    ), e.return = t, t.child = e;
  }
  function Js(t, e) {
    return t = Ye(22, t, null, e), t.lanes = 0, t;
  }
  function Fs(t, e, n) {
    return Sl(e, t.child, null, n), t = w0(
      e,
      e.pendingProps.children
    ), t.flags |= 2, e.memoizedState = null, t;
  }
  function _p(t, e, n, a, s, u, d, v) {
    if (n)
      return e.flags & 256 ? (Ya(e), e.flags &= -257, Fs(
        t,
        e,
        v
      )) : e.memoizedState !== null ? (Va(), e.child = t.child, e.flags |= 128, null) : (Va(), u = s.fallback, d = e.mode, s = Js(
        { mode: "visible", children: s.children },
        d
      ), u = ml(
        u,
        d,
        v,
        null
      ), u.flags |= 2, s.return = e, u.return = e, s.sibling = u, e.child = s, Sl(e, t.child, null, v), s = e.child, s.memoizedState = x0(v), s.childLanes = b0(
        t,
        a,
        v
      ), e.memoizedState = v0, ho(null, s));
    if (Ya(e), xc(u)) {
      if (a = u.nextSibling && u.nextSibling.dataset, a) var T = a.dgst;
      return a = T, a !== "" && (s = Error(o(419)), s.stack = "", s.digest = a, to({ value: s, source: null, stack: null })), Fs(
        t,
        e,
        v
      );
    }
    if (ue || yl(t, e, v, !1), a = (v & t.childLanes) !== 0, ue || a) {
      if (La.current !== null)
        return Fs(
          t,
          e,
          v
        );
      if (a = Vt, a !== null && (s = Tf(
        a,
        v
      ), s !== 0 && s !== d.retryLane))
        throw d.retryLane = s, dl(t, s), Qe(a, t, s), p0;
      return vc(u) || dr(), Fs(
        t,
        e,
        v
      );
    }
    return vc(u) ? (e.flags |= 192, e.child = t.child, null) : (t = d.treeContext, Qt = bn(u.nextSibling), xe = e, vt = !0, ka = null, vn = !1, t !== null && Th(e, t), e = w0(
      e,
      s.children
    ), e.flags |= 134221824, e);
  }
  function Vd(t, e, n) {
    t.lanes |= e;
    var a = t.alternate;
    a !== null && (a.lanes |= e), Os(t.return, e, n);
  }
  function Xd(t) {
    for (var e = null; t !== null; ) {
      var n = t.alternate;
      n !== null && js(n) === null && (e = t), t = t.sibling;
    }
    return e;
  }
  function Is(t, e, n, a, s, u) {
    var d = t.memoizedState;
    d === null ? t.memoizedState = {
      isBackwards: e,
      rendering: null,
      renderingStartTime: 0,
      last: a,
      tail: n,
      tailMode: s,
      treeForkCount: u
    } : (d.isBackwards = e, d.rendering = null, d.renderingStartTime = 0, d.last = a, d.tail = n, d.tailMode = s, d.treeForkCount = u);
  }
  function M0(t) {
    var e = t.child;
    for (t.child = null; e !== null; ) {
      var n = e.sibling;
      e.sibling = t.child, t.child = e, e = n;
    }
  }
  function S0(t, e, n) {
    var a = e.pendingProps, s = a.revealOrder, u = a.tail;
    a = a.children;
    var d = Ae.current;
    if (e.flags & 128)
      return ro(e, d), null;
    var v = (d & 2) !== 0;
    if (v ? (d = d & 1 | 2, e.flags |= 128) : d &= 1, ro(e, d), s === "backwards" && t !== null ? (M0(t), me(t, e, a, n), M0(t)) : me(t, e, a, n), a = vt ? Pi : 0, !v && t !== null && (t.flags & 128) !== 0)
      t: for (t = e.child; t !== null; ) {
        if (t.tag === 13)
          t.memoizedState !== null && Vd(t, n, e);
        else if (t.tag === 19)
          Vd(t, n, e);
        else if (t.child !== null) {
          t.child.return = t, t = t.child;
          continue;
        }
        if (t === e) break t;
        for (; t.sibling === null; ) {
          if (t.return === null || t.return === e)
            break t;
          t = t.return;
        }
        t.sibling.return = t.return, t = t.sibling;
      }
    switch (s) {
      case "backwards":
        n = Xd(e.child), n === null ? (s = e.child, e.child = null) : (s = n.sibling, n.sibling = null, M0(e)), Is(
          e,
          !0,
          s,
          null,
          u,
          a
        );
        break;
      case "unstable_legacy-backwards":
        for (n = null, s = e.child, e.child = null; s !== null; ) {
          if (t = s.alternate, t !== null && js(t) === null) {
            e.child = s;
            break;
          }
          t = s.sibling, s.sibling = n, n = s, s = t;
        }
        Is(
          e,
          !0,
          n,
          null,
          u,
          a
        );
        break;
      case "together":
        Is(
          e,
          !1,
          null,
          null,
          void 0,
          a
        );
        break;
      case "independent":
        e.memoizedState = null;
        break;
      default:
        n = Xd(e.child), n === null ? (s = e.child, e.child = null) : (s = n.sibling, n.sibling = null), Is(
          e,
          !1,
          s,
          n,
          u,
          a
        );
    }
    return e.child;
  }
  function Zd(t, e, n) {
    var a = e.pendingProps;
    return ja(e, e.type, a.value), me(t, e, a.children, n), e.child;
  }
  function va(t, e, n) {
    if (t !== null && (e.dependencies = t.dependencies), Ka |= e.lanes, (n & e.childLanes) === 0)
      if (t !== null) {
        if (yl(
          t,
          e,
          n,
          !1
        ), (n & e.childLanes) === 0)
          return null;
      } else return null;
    if (t !== null && e.child !== t.child)
      throw Error(o(153));
    if (e.child !== null) {
      for (t = e.child, n = ha(t, t.pendingProps), e.child = n, n.return = e; t.sibling !== null; )
        t = t.sibling, n = n.sibling = ha(t, t.pendingProps), n.return = e;
      n.sibling = null;
    }
    return e.child;
  }
  function T0(t, e) {
    return (t.lanes & e) !== 0 ? !0 : (t = t.dependencies, !!(t !== null && Ns(t)));
  }
  function Dp(t, e, n) {
    switch (e.tag) {
      case 3:
        es(e, e.stateNode.containerInfo), ja(e, se, t.memoizedState.cache), gl();
        break;
      case 27:
      case 5:
        Wr(e);
        break;
      case 4:
        es(e, e.stateNode.containerInfo);
        break;
      case 10:
        ja(
          e,
          e.type,
          e.memoizedProps.value
        );
        break;
      case 31:
        if (e.memoizedState !== null)
          return e.flags |= 128, Fu(e), null;
        break;
      case 13:
        var a = e.memoizedState;
        if (a !== null) {
          if (a.dehydrated !== null)
            return Ya(e), e.flags |= 128, null;
          a = yl(
            t,
            e,
            n,
            !1
          );
          var s = e.child.childLanes;
          return a || (n & s) !== 0 ? Yd(t, e, n) : (Ya(e), t = va(
            t,
            e,
            n
          ), t !== null ? t.sibling : null);
        }
        Ya(e);
        break;
      case 19:
        if (e.flags & 128)
          return S0(
            t,
            e,
            n
          );
        if (s = (t.flags & 128) !== 0, a = (n & e.childLanes) !== 0, a || (yl(
          t,
          e,
          n,
          !1
        ), a = (n & e.childLanes) !== 0), s) {
          if (a)
            return S0(
              t,
              e,
              n
            );
          e.flags |= 128;
        }
        if (s = e.memoizedState, s !== null && (s.rendering = null, s.tail = null, s.lastEffect = null), ro(e, Ae.current), a) break;
        return null;
      case 22:
        return e.lanes = 0, jd(
          t,
          e,
          n,
          e.pendingProps
        );
      case 24:
        ja(e, se, t.memoizedState.cache);
    }
    return va(t, e, n);
  }
  function Qd(t, e, n) {
    if (t !== null)
      if (t.memoizedProps !== e.pendingProps)
        ue = !0;
      else {
        if (!T0(t, n) && (e.flags & 128) === 0)
          return ue = !1, Dp(
            t,
            e,
            n
          );
        ue = (t.flags & 131072) !== 0;
      }
    else
      ue = !1, vt && (e.flags & 1048576) !== 0 && Sh(e, Pi, e.index);
    switch (e.lanes = 0, e.tag) {
      case 16:
        t: {
          var a = e.pendingProps;
          if (t = wl(e.elementType), e.type = t, typeof t == "function")
            Ru(t) ? (a = El(t, a), e.tag = 1, e = Hd(
              null,
              e,
              t,
              a,
              n
            )) : (e.tag = 0, e = y0(
              null,
              e,
              t,
              a,
              n
            ));
          else {
            if (t != null) {
              var s = t.$$typeof;
              if (s === B) {
                e.tag = 11, e = Dd(
                  null,
                  e,
                  t,
                  a,
                  n
                );
                break t;
              } else if (s === at) {
                e.tag = 14, e = kd(
                  null,
                  e,
                  t,
                  a,
                  n
                );
                break t;
              } else if (s === tt) {
                e.tag = 10, e.type = t, e = Zd(
                  null,
                  e,
                  n
                );
                break t;
              }
            }
            throw e = Nt(t) || t, Error(o(306, e, ""));
          }
        }
        return e;
      case 0:
        return y0(
          t,
          e,
          e.type,
          e.pendingProps,
          n
        );
      case 1:
        return a = e.type, s = El(
          a,
          e.pendingProps
        ), Hd(
          t,
          e,
          a,
          s,
          n
        );
      case 3:
        t: {
          if (es(
            e,
            e.stateNode.containerInfo
          ), t === null) throw Error(o(387));
          a = e.pendingProps;
          var u = e.memoizedState;
          s = u.element, Xu(t, e), so(e, a, null, n);
          var d = e.memoizedState;
          if (a = d.cache, ja(e, se, a), a !== u.cache && Gu(
            e,
            [se],
            n,
            !0
          ), oo(), a = d.element, u.isDehydrated)
            if (u = {
              element: a,
              isDehydrated: !1,
              cache: d.cache
            }, e.updateQueue.baseState = u, e.memoizedState = u, e.flags & 256) {
              e = Ld(
                t,
                e,
                a,
                n
              );
              break t;
            } else if (a !== s) {
              s = gn(
                Error(o(424)),
                e
              ), to(s), e = Ld(
                t,
                e,
                a,
                n
              );
              break t;
            } else {
              switch (t = e.stateNode.containerInfo, t.nodeType) {
                case 9:
                  t = t.body;
                  break;
                default:
                  t = t.nodeName === "HTML" ? t.ownerDocument.body : t;
              }
              for (Qt = bn(t.firstChild), xe = e, vt = !0, ka = null, vn = !0, n = jh(
                e,
                null,
                a,
                n
              ), e.child = n; n; )
                n.flags = n.flags & -3 | 134221824, n = n.sibling;
            }
          else {
            if (gl(), a === s) {
              e = va(
                t,
                e,
                n
              );
              break t;
            }
            me(t, e, a, n);
          }
          e = e.child;
        }
        return e;
      case 26:
        return si(t, e), t === null ? (n = y2(
          e.type,
          null,
          e.pendingProps,
          null
        )) ? e.memoizedState = n : vt || (e.stateNode = I1(
          e.type,
          e.pendingProps,
          Na.current,
          e
        )) : e.memoizedState = y2(
          e.type,
          t.memoizedProps,
          e.pendingProps,
          t.memoizedState
        ), null;
      case 27:
        return Wr(e), t === null && vt && (a = e.stateNode = d2(
          e.type,
          e.pendingProps,
          Na.current
        ), xe = e, vn = !0, s = Qt, Wa(e.type) ? (bc = s, Qt = bn(a.firstChild)) : Qt = s), me(
          t,
          e,
          e.pendingProps.children,
          n
        ), si(t, e), t === null && (e.flags |= 4194304), e.child;
      case 5:
        return t === null && vt && ((s = a = Qt) && (a = O5(
          a,
          e.type,
          e.pendingProps,
          vn
        ), a !== null ? (e.stateNode = a, xe = e, Qt = bn(a.firstChild), vn = !1, s = !0) : s = !1), s || Ba(e)), Wr(e), s = e.type, u = e.pendingProps, d = t !== null ? t.memoizedProps : null, a = u.children, fc(s, u) ? a = null : d !== null && fc(s, d) && (e.flags |= 32), e.memoizedState !== null && (s = $u(
          t,
          e,
          Mp,
          null,
          null,
          n
        ), Ei._currentValue = s), si(t, e), me(t, e, a, n), e.child;
      case 6:
        return t === null && vt && ((t = n = Qt) && (n = N5(
          n,
          e.pendingProps,
          vn
        ), n !== null ? (e.stateNode = n, xe = e, Qt = null, t = !0) : t = !1), t || Ba(e)), null;
      case 13:
        return Yd(t, e, n);
      case 4:
        return es(
          e,
          e.stateNode.containerInfo
        ), a = e.pendingProps, t === null ? e.child = Sl(
          e,
          null,
          a,
          n
        ) : me(t, e, a, n), e.child;
      case 11:
        return Dd(
          t,
          e,
          e.type,
          e.pendingProps,
          n
        );
      case 7:
        return a = e.pendingProps, si(t, e), me(t, e, a, n), e.child;
      case 8:
        return me(
          t,
          e,
          e.pendingProps.children,
          n
        ), e.child;
      case 12:
        return me(
          t,
          e,
          e.pendingProps.children,
          n
        ), e.child;
      case 10:
        return Zd(t, e, n);
      case 9:
        return s = e.type._context, a = e.pendingProps.children, vl(e), s = Te(s), a = a(s), e.flags |= 1, me(t, e, a, n), e.child;
      case 14:
        return kd(
          t,
          e,
          e.type,
          e.pendingProps,
          n
        );
      case 15:
        return Bd(
          t,
          e,
          e.type,
          e.pendingProps,
          n
        );
      case 19:
        return S0(t, e, n);
      case 31:
        return Rp(t, e, n);
      case 22:
        return jd(
          t,
          e,
          n,
          e.pendingProps
        );
      case 24:
        return vl(e), a = Te(se), t === null ? (s = Lu(), s === null && (s = Vt, u = qu(), s.pooledCache = u, u.refCount++, u !== null && (s.pooledCacheLanes |= n), s = u), e.memoizedState = { parent: a, cache: s }, Vu(e), ja(e, se, s)) : ((t.lanes & n) !== 0 && (Xu(t, e), so(e, null, null, n), oo()), s = t.memoizedState, u = e.memoizedState, s.parent !== a ? (s = { parent: a, cache: a }, e.memoizedState = s, e.lanes === 0 && (e.memoizedState = e.updateQueue.baseState = s), ja(e, se, a)) : (a = u.cache, ja(e, se, a), a !== s.cache && Gu(
          e,
          [se],
          n,
          !0
        ))), me(
          t,
          e,
          e.pendingProps.children,
          n
        ), e.child;
      case 30:
        return e.stateNode === null && (e.stateNode = {
          autoName: null,
          paired: null,
          clones: null,
          ref: null
        }), a = e.pendingProps, a.name != null && a.name !== "auto" ? e.flags |= t === null ? 18882560 : 18874368 : vt && Es(e), t !== null && t.memoizedProps.name !== a.name ? e.flags |= 4194816 : si(t, e), me(t, e, a.children, n), e.child;
      case 29:
        throw e.pendingProps;
    }
    throw Error(o(156, e.tag));
  }
  function xa(t) {
    t.flags |= 4;
  }
  function E0(t, e, n, a, s) {
    var u;
    if ((u = (t.mode & 32) !== 0) && (u = n === null ? w2(e, a) : w2(e, a) && (a.src !== n.src || a.srcSet !== n.srcSet)), u) {
      if (t.flags |= 16777216, (s & 335544128) === s)
        if (t.stateNode.complete) t.flags |= 8192;
        else if (O1()) t.flags |= 8192;
        else
          throw Ml = _s, Yu;
    } else t.flags &= -16777217;
  }
  function Kd(t, e) {
    if (e.type !== "stylesheet" || (e.state.loading & 4) !== 0)
      t.flags &= -16777217;
    else if (t.flags |= 16777216, !M2(e))
      if (O1()) t.flags |= 8192;
      else
        throw Ml = _s, Yu;
  }
  function Ws(t, e) {
    e !== null && (t.flags |= 4), t.flags & 16384 && (e = t.tag !== 22 ? wf() : 536870912, t.lanes |= e, hi |= e);
  }
  function mo(t, e) {
    if (!vt)
      switch (t.tailMode) {
        case "visible":
          break;
        case "collapsed":
          for (var n = t.tail, a = null; n !== null; )
            n.alternate !== null && (a = n), n = n.sibling;
          a === null ? e || t.tail === null ? t.tail = null : t.tail.sibling = null : a.sibling = null;
          break;
        default:
          for (e = t.tail, n = null; e !== null; )
            e.alternate !== null && (n = e), e = e.sibling;
          n === null ? t.tail = null : n.sibling = null;
      }
  }
  function Kt(t) {
    var e = t.alternate !== null && t.alternate.child === t.child, n = 0, a = 0;
    if (e)
      for (var s = t.child; s !== null; )
        n |= s.lanes | s.childLanes, a |= s.subtreeFlags & 1206910976, a |= s.flags & 1206910976, s.return = t, s = s.sibling;
    else
      for (s = t.child; s !== null; )
        n |= s.lanes | s.childLanes, a |= s.subtreeFlags, a |= s.flags, s.return = t, s = s.sibling;
    return t.subtreeFlags |= a, t.childLanes = n, e;
  }
  function kp(t, e, n) {
    var a = e.pendingProps;
    switch (ku(e), e.tag) {
      case 16:
      case 15:
      case 0:
      case 11:
      case 7:
      case 8:
      case 12:
      case 9:
      case 14:
        return Kt(e), null;
      case 1:
        return Kt(e), null;
      case 3:
        return n = e.stateNode, a = null, t !== null && (a = t.memoizedState.cache), e.memoizedState.cache !== a && (e.flags |= 2048), ga(se), Gl(), n.pendingContext && (n.context = n.pendingContext, n.pendingContext = null), (t === null || t.child === null) && (ti(e) ? xa(e) : t === null || t.memoizedState.isDehydrated && (e.flags & 256) === 0 || (e.flags |= 1024, ju())), Kt(e), null;
      case 26:
        var s = e.type, u = e.memoizedState;
        return t === null ? (xa(e), u !== null ? (Kt(e), Kd(e, u)) : (Kt(e), E0(
          e,
          s,
          null,
          a,
          n
        ))) : u ? u !== t.memoizedState ? (xa(e), Kt(e), Kd(e, u)) : (Kt(e), e.flags &= -16777217) : (t = t.memoizedProps, t !== a && xa(e), Kt(e), E0(
          e,
          s,
          t,
          a,
          n
        )), null;
      case 27:
        if (ns(e), n = Na.current, s = e.type, t !== null && e.stateNode != null)
          t.memoizedProps !== a && xa(e);
        else {
          if (!a) {
            if (e.stateNode === null)
              throw Error(o(166));
            return Kt(e), e.subtreeFlags &= -33554433, null;
          }
          t = Xn.current, ti(e) ? Eh(e) : (t = d2(s, a, n), e.stateNode = t, xa(e));
        }
        return Kt(e), e.subtreeFlags &= -33554433, null;
      case 5:
        if (ns(e), s = e.type, t !== null && e.stateNode != null)
          t.memoizedProps !== a && xa(e);
        else {
          if (!a) {
            if (e.stateNode === null)
              throw Error(o(166));
            return Kt(e), e.subtreeFlags &= -33554433, null;
          }
          if (u = Xn.current, ti(e))
            Eh(e);
          else {
            var d = Eo(
              Na.current
            );
            switch (u) {
              case 1:
                u = d.createElementNS(
                  "http://www.w3.org/2000/svg",
                  s
                );
                break;
              case 2:
                u = d.createElementNS(
                  "http://www.w3.org/1998/Math/MathML",
                  s
                );
                break;
              default:
                switch (s) {
                  case "svg":
                    u = d.createElementNS(
                      "http://www.w3.org/2000/svg",
                      s
                    );
                    break;
                  case "math":
                    u = d.createElementNS(
                      "http://www.w3.org/1998/Math/MathML",
                      s
                    );
                    break;
                  case "script":
                    u = d.createElement("div"), u.innerHTML = "<script><\/script>", u = u.removeChild(
                      u.firstChild
                    );
                    break;
                  case "select":
                    u = typeof a.is == "string" ? d.createElement("select", {
                      is: a.is
                    }) : d.createElement("select"), a.multiple ? u.multiple = !0 : a.size && (u.size = a.size);
                    break;
                  default:
                    u = typeof a.is == "string" ? d.createElement(s, { is: a.is }) : d.createElement(s);
                }
            }
            u[Se] = e, u[Le] = a;
            t: for (d = e.child; d !== null; ) {
              if (d.tag === 5 || d.tag === 6)
                u.appendChild(d.stateNode);
              else if (d.tag !== 4 && d.tag !== 27 && d.child !== null) {
                d.child.return = d, d = d.child;
                continue;
              }
              if (d === e) break t;
              for (; d.sibling === null; ) {
                if (d.return === null || d.return === e)
                  break t;
                d = d.return;
              }
              d.sibling.return = d.return, d = d.sibling;
            }
            e.stateNode = u;
            t: switch (Ne(u, s, a), s) {
              case "button":
              case "input":
              case "select":
              case "textarea":
                a = !!a.autoFocus;
                break t;
              case "img":
                a = !0;
                break t;
              default:
                a = !1;
            }
            a && xa(e);
          }
        }
        return Kt(e), e.subtreeFlags &= -33554433, E0(
          e,
          e.type,
          t === null ? null : t.memoizedProps,
          e.pendingProps,
          n
        ), null;
      case 6:
        if (t && e.stateNode != null)
          t.memoizedProps !== a && xa(e);
        else {
          if (typeof a != "string" && e.stateNode === null)
            throw Error(o(166));
          if (t = Na.current, ti(e)) {
            if (t = e.stateNode, n = e.memoizedProps, a = null, s = xe, s !== null)
              switch (s.tag) {
                case 27:
                case 5:
                  a = s.memoizedProps;
              }
            t[Se] = e, t = !!(t.nodeValue === n || a !== null && a.suppressHydrationWarning === !0 || Q1(t.nodeValue, n)), t || Ba(e, !0);
          } else
            t = Eo(t).createTextNode(
              a
            ), t[Se] = e, e.stateNode = t;
        }
        return Kt(e), null;
      case 31:
        if (n = e.memoizedState, t === null || t.memoizedState !== null) {
          if (a = ti(e), n !== null) {
            if (t === null) {
              if (!a) throw Error(o(318));
              if (t = e.memoizedState, t = t !== null ? t.dehydrated : null, !t) throw Error(o(557));
              t[Se] = e;
            } else
              gl(), (e.flags & 128) === 0 && (e.memoizedState = null), e.flags |= 4;
            Kt(e), t = !1;
          } else
            n = ju(), t !== null && t.memoizedState !== null && (t.memoizedState.hydrationErrors = n), t = !0;
          if (!t)
            return e.flags & 256 ? (nn(e), e) : (nn(e), null);
          if ((e.flags & 128) !== 0)
            throw Error(o(558));
        }
        return Kt(e), null;
      case 13:
        if (a = e.memoizedState, t === null || t.memoizedState !== null && t.memoizedState.dehydrated !== null) {
          if (s = ti(e), a !== null && a.dehydrated !== null) {
            if (t === null) {
              if (!s) throw Error(o(318));
              if (s = e.memoizedState, s = s !== null ? s.dehydrated : null, !s) throw Error(o(317));
              s[Se] = e;
            } else
              gl(), (e.flags & 128) === 0 && (e.memoizedState = null), e.flags |= 4;
            Kt(e), s = !1;
          } else
            s = ju(), t !== null && t.memoizedState !== null && (t.memoizedState.hydrationErrors = s), s = !0;
          if (!s)
            return e.flags & 256 ? (nn(e), e) : (nn(e), null);
        }
        return nn(e), (e.flags & 128) !== 0 ? (e.lanes = n, e) : (n = a !== null, t = t !== null && t.memoizedState !== null, n && (a = e.child, s = null, a.alternate !== null && a.alternate.memoizedState !== null && a.alternate.memoizedState.cachePool !== null && (s = a.alternate.memoizedState.cachePool.pool), u = null, a.memoizedState !== null && a.memoizedState.cachePool !== null && (u = a.memoizedState.cachePool.pool), u !== s && (a.flags |= 2048)), n !== t && n && (e.child.flags |= 8192), Ws(e, e.updateQueue), Kt(e), null);
      case 4:
        return Gl(), t === null && oc(e.stateNode.containerInfo), e.flags |= 67108864, Kt(e), null;
      case 10:
        return ga(e.type), Kt(e), null;
      case 19:
        if (Iu(e), a = e.memoizedState, a === null) return Kt(e), null;
        if (s = (e.flags & 128) !== 0, u = a.rendering, u === null)
          if (s) mo(a, !1);
          else {
            if (le !== 0 || t !== null && (t.flags & 128) !== 0)
              for (t = e.child; t !== null; ) {
                if (u = js(t), u !== null) {
                  for (e.flags |= 128, mo(a, !1), t = u.updateQueue, e.updateQueue = t, Ws(e, t), e.subtreeFlags = 0, t = n, n = e.child; n !== null; )
                    bh(n, t), n = n.sibling;
                  return ro(
                    e,
                    Ae.current & 1 | 2
                  ), vt && da(e, a.treeForkCount), e.child;
                }
                t = t.sibling;
              }
            a.tail !== null && We() > ur && (e.flags |= 128, s = !0, mo(a, !1), e.lanes = 4194304);
          }
        else {
          if (!s)
            if (t = js(u), t !== null) {
              if (e.flags |= 128, s = !0, t = t.updateQueue, e.updateQueue = t, Ws(e, t), mo(a, !0), a.tail === null && a.tailMode !== "collapsed" && a.tailMode !== "visible" && !u.alternate && !vt)
                return Kt(e), null;
            } else
              2 * We() - a.renderingStartTime > ur && n !== 536870912 && (e.flags |= 128, s = !0, mo(a, !1), e.lanes = 4194304);
          a.isBackwards ? (u.sibling = e.child, e.child = u) : (t = a.last, t !== null ? t.sibling = u : e.child = u, a.last = u);
        }
        if (a.tail !== null) {
          t = a.tail;
          t: {
            for (n = t; n !== null; ) {
              if (n.alternate !== null) {
                n = !1;
                break t;
              }
              n = n.sibling;
            }
            n = !0;
          }
          return a.rendering = t, a.tail = t.sibling, a.renderingStartTime = We(), t.sibling = null, u = Ae.current, u = s ? u & 1 | 2 : u & 1, a.tailMode === "visible" || a.tailMode === "collapsed" || !n || vt ? ro(e, u) : (n = u, Zt(Ee, e), Zt(Ae, n), _e === null && (_e = e)), vt && da(e, a.treeForkCount), t;
        }
        return Kt(e), null;
      case 22:
      case 23:
        return nn(e), Ju(), a = e.memoizedState !== null, t !== null ? t.memoizedState !== null !== a && (e.flags |= 8192) : a && (e.flags |= 8192), a ? (n & 536870912) !== 0 && (e.flags & 128) === 0 && (Kt(e), e.subtreeFlags & 6 && (e.flags |= 8192)) : Kt(e), n = e.updateQueue, n !== null && Ws(e, n.retryQueue), n = null, t !== null && t.memoizedState !== null && t.memoizedState.cachePool !== null && (n = t.memoizedState.cachePool.pool), a = null, e.memoizedState !== null && e.memoizedState.cachePool !== null && (a = e.memoizedState.cachePool.pool), a !== n && (e.flags |= 2048), t !== null && Me(bl), null;
      case 24:
        return n = null, t !== null && (n = t.memoizedState.cache), e.memoizedState.cache !== n && (e.flags |= 2048), ga(se), Kt(e), null;
      case 25:
        return null;
      case 30:
        return e.flags |= 33554432, Kt(e), null;
    }
    throw Error(o(156, e.tag));
  }
  function Bp(t, e) {
    switch (ku(e), e.tag) {
      case 1:
        return t = e.flags, t & 65536 ? (e.flags = t & -65537 | 128, e) : null;
      case 3:
        return ga(se), Gl(), t = e.flags, (t & 65536) !== 0 && (t & 128) === 0 ? (e.flags = t & -65537 | 128, e) : null;
      case 26:
      case 27:
      case 5:
        return ns(e), null;
      case 31:
        if (e.memoizedState !== null) {
          if (nn(e), e.alternate === null)
            throw Error(o(340));
          gl();
        }
        return t = e.flags, t & 65536 ? (e.flags = t & -65537 | 128, e) : null;
      case 13:
        if (nn(e), t = e.memoizedState, t !== null && t.dehydrated !== null) {
          if (e.alternate === null)
            throw Error(o(340));
          gl();
        }
        return t = e.flags, t & 65536 ? (e.flags = t & -65537 | 128, e) : null;
      case 19:
        return Iu(e), t = e.flags, t & 65536 ? (e.flags = t & -65537 | 128, t = e.memoizedState, t !== null && (t.rendering = null, t.tail = null), e.flags |= 4, e) : null;
      case 4:
        return Gl(), null;
      case 10:
        return ga(e.type), null;
      case 22:
      case 23:
        return nn(e), Ju(), t !== null && Me(bl), t = e.flags, t & 65536 ? (e.flags = t & -65537 | 128, e) : null;
      case 24:
        return ga(se), null;
      case 25:
        return null;
      default:
        return null;
    }
  }
  function Jd(t, e) {
    switch (ku(e), e.tag) {
      case 3:
        ga(se), Gl();
        break;
      case 26:
      case 27:
      case 5:
        ns(e);
        break;
      case 4:
        Gl();
        break;
      case 31:
        e.memoizedState !== null && nn(e);
        break;
      case 13:
        nn(e);
        break;
      case 19:
        Iu(e);
        break;
      case 10:
        ga(e.type);
        break;
      case 22:
      case 23:
        nn(e), Ju(), t !== null && Me(bl);
        break;
      case 24:
        ga(se);
    }
  }
  function go(t, e) {
    try {
      var n = e.updateQueue, a = n !== null ? n.lastEffect : null;
      if (a !== null) {
        var s = a.next;
        n = s;
        do {
          if ((n.tag & t) === t) {
            a = void 0;
            var u = n.create, d = n.inst;
            a = u(), d.destroy = a;
          }
          n = n.next;
        } while (n !== s);
      }
    } catch (v) {
      Gt(e, e.return, v);
    }
  }
  function Xa(t, e, n) {
    try {
      var a = e.updateQueue, s = a !== null ? a.lastEffect : null;
      if (s !== null) {
        var u = s.next;
        a = u;
        do {
          if ((a.tag & t) === t) {
            var d = a.inst, v = d.destroy;
            if (v !== void 0) {
              d.destroy = void 0, s = e;
              var T = n, D = v;
              try {
                D();
              } catch (q) {
                Gt(
                  s,
                  T,
                  q
                );
              }
            }
          }
          a = a.next;
        } while (a !== u);
      }
    } catch (q) {
      Gt(e, e.return, q);
    }
  }
  function Fd(t) {
    var e = t.updateQueue;
    if (e !== null) {
      var n = t.stateNode;
      try {
        Gh(e, n);
      } catch (a) {
        Gt(t, t.return, a);
      }
    }
  }
  function Id(t, e, n) {
    n.props = El(
      t.type,
      t.memoizedProps
    ), n.state = t.memoizedState;
    try {
      n.componentWillUnmount();
    } catch (a) {
      Gt(t, e, a);
    }
  }
  function Jn(t, e) {
    try {
      var n = t.ref;
      if (n !== null) {
        switch (t.tag) {
          case 26:
          case 27:
          case 5:
            var a = t.stateNode;
            break;
          case 30:
            var s = t.stateNode, u = ca(t.memoizedProps, s);
            (s.ref === null || s.ref.name !== u) && (s.ref = a2(u)), a = s.ref;
            break;
          case 7:
            if (t.stateNode === null) {
              var d = new rn(t);
              p(
                t.child,
                !1,
                E5,
                d,
                void 0,
                void 0
              ), t.stateNode = d;
            }
            a = t.stateNode;
            break;
          default:
            a = t.stateNode;
        }
        typeof n == "function" ? t.refCleanup = n(a) : n.current = a;
      }
    } catch (v) {
      Gt(t, e, v);
    }
  }
  function Oe(t, e) {
    var n = t.ref, a = t.refCleanup;
    if (n !== null)
      if (typeof a == "function")
        try {
          a();
        } catch (s) {
          Gt(t, e, s);
        } finally {
          t.refCleanup = null, t = t.alternate, t != null && (t.refCleanup = null);
        }
      else if (typeof n == "function")
        try {
          n(null);
        } catch (s) {
          Gt(t, e, s);
        }
      else n.current = null;
  }
  function $s(t, e) {
    if ((t.tag === 5 || t.tag === 27 || t.tag === 6) && t.alternate === null && e !== null)
      for (var n = 0; n < e.length; n++)
        u2(
          t.stateNode,
          e[n]
        );
  }
  function Wd(t) {
    for (var e = t.return; e !== null && (O0(e) && u2(t.stateNode, e.stateNode), !A0(e)); )
      e = e.return;
  }
  function po(t) {
    for (var e = t.return; e !== null && (O0(e) && A5(t.stateNode, e.stateNode), !A0(e)); )
      e = e.return;
  }
  function A0(t) {
    return t.tag === 5 || t.tag === 3 || t.tag === 27;
  }
  function O0(t) {
    return t && t.tag === 7 && t.stateNode !== null;
  }
  function N0(t) {
    var e = t.type, n = t.memoizedProps, a = t.stateNode;
    try {
      t: switch (e) {
        case "button":
        case "input":
        case "select":
        case "textarea":
          n.autoFocus && a.focus();
          break t;
        case "img":
          n.src ? a.src = n.src : n.srcSet && (a.srcset = n.srcSet);
      }
    } catch (s) {
      Gt(t, t.return, s);
    }
  }
  function z0(t, e, n) {
    try {
      var a = t.stateNode;
      s5(a, t.type, n, e), a[Le] = e;
    } catch (s) {
      Gt(t, t.return, s);
    }
  }
  function $d(t) {
    return t.tag === 5 || t.tag === 3 || t.tag === 26 || t.tag === 27 && Wa(t.type) || t.tag === 4;
  }
  function C0(t) {
    t: for (; ; ) {
      for (; t.sibling === null; ) {
        if (t.return === null || $d(t.return)) return null;
        t = t.return;
      }
      for (t.sibling.return = t.return, t = t.sibling; t.tag !== 5 && t.tag !== 6 && t.tag !== 18; ) {
        if (t.tag === 27 && Wa(t.type) || t.flags & 2 || t.child === null || t.tag === 4) continue t;
        t.child.return = t, t = t.child;
      }
      if (!(t.flags & 2)) return t.stateNode;
    }
  }
  function R0(t, e, n, a) {
    var s = t.tag;
    if (s === 5 || s === 6)
      s = t.stateNode, e ? (n.nodeType === 9 ? n.body : n.nodeName === "HTML" ? n.ownerDocument.body : n).insertBefore(s, e) : (e = n.nodeType === 9 ? n.body : n.nodeName === "HTML" ? n.ownerDocument.body : n, e.appendChild(s), n = n._reactRootContainer, n != null || e.onclick !== null || (e.onclick = Zn)), $s(t, a), zt = !0;
    else if (s !== 4 && (s === 27 && ($s(t, a), a = null, Wa(t.type) && (n = t.stateNode, e = null)), t = t.child, t !== null))
      for (R0(
        t,
        e,
        n,
        a
      ), t = t.sibling; t !== null; )
        R0(
          t,
          e,
          n,
          a
        ), t = t.sibling;
  }
  function Ps(t, e, n, a) {
    var s = t.tag;
    if (s === 5 || s === 6)
      s = t.stateNode, e ? n.insertBefore(s, e) : n.appendChild(s), $s(t, a), zt = !0;
    else if (s !== 4 && (s === 27 && ($s(t, a), a = null, Wa(t.type) && (n = t.stateNode)), t = t.child, t !== null))
      for (Ps(
        t,
        e,
        n,
        a
      ), t = t.sibling; t !== null; )
        Ps(
          t,
          e,
          n,
          a
        ), t = t.sibling;
  }
  function Pd(t) {
    var e = t.stateNode, n = t.memoizedProps;
    try {
      for (var a = t.type, s = e.attributes; s.length; )
        e.removeAttributeNode(s[0]);
      Ne(e, a, n), e[Se] = t, e[Le] = n;
    } catch (u) {
      Gt(t, t.return, u);
    }
  }
  var tr = !1, an = null;
  function t1(t) {
    (t.tag === 30 || (t.subtreeFlags & 33554432) !== 0) && (tr = !0);
  }
  var Fn = null;
  function e1() {
    var t = Fn;
    return Fn = null, t;
  }
  var Ve = 0;
  function ri(t, e, n, a, s) {
    return Ve = 0, n1(
      t.child,
      e,
      n,
      a,
      s
    );
  }
  function n1(t, e, n, a, s) {
    for (var u = !1; t !== null; ) {
      if (t.tag === 5) {
        var d = t.stateNode;
        if (a !== null) {
          var v = mc(d);
          a.push(v), v.view && (u = !0);
        } else
          u || mc(d).view && (u = !0);
        tr = !0, e2(
          d,
          Ve === 0 ? e : e + "_" + Ve,
          n
        ), Ve++;
      } else (t.tag !== 22 || t.memoizedState === null) && (t.tag === 30 && s || n1(
        t.child,
        e,
        n,
        a,
        s
      ) && (u = !0));
      t = t.sibling;
    }
    return u;
  }
  function In(t, e) {
    for (; t !== null; )
      t.tag === 5 ? n2(t.stateNode, t.memoizedProps) : (t.tag !== 22 || t.memoizedState === null) && (t.tag === 30 && e || In(
        t.child,
        e
      )), t = t.sibling;
  }
  function er(t) {
    if ((t.subtreeFlags & 18874368) !== 0)
      for (t = t.child; t !== null; ) {
        if ((t.tag !== 22 || t.memoizedState === null) && (er(t), t.tag === 30 && (t.flags & 18874368) !== 0 && t.stateNode.paired)) {
          var e = t.memoizedProps;
          if (e.name == null || e.name === "auto")
            throw Error(o(544));
          var n = e.name;
          e = fa(e.default, e.share), e !== "none" && (ri(
            t,
            n,
            e,
            null,
            !1
          ) || In(t.child, !1));
        }
        t = t.sibling;
      }
  }
  function _0(t, e) {
    if (t.tag === 30) {
      var n = t.stateNode, a = t.memoizedProps, s = ca(a, n), u = fa(
        a.default,
        n.paired ? a.share : a.enter
      );
      u !== "none" ? ri(t, s, u, null, !1) ? (er(t), n.paired || e || pi(t, a.onEnter)) : In(t.child, !1) : er(t);
    } else if ((t.subtreeFlags & 33554432) !== 0)
      for (t = t.child; t !== null; )
        _0(t, e), t = t.sibling;
    else er(t);
  }
  function D0(t) {
    if (an !== null && an.size !== 0) {
      var e = an;
      if ((t.subtreeFlags & 18874368) !== 0)
        for (t = t.child; t !== null; ) {
          if (t.tag !== 22 || t.memoizedState === null) {
            if (t.tag === 30 && (t.flags & 18874368) !== 0) {
              var n = t.memoizedProps, a = n.name;
              if (a != null && a !== "auto") {
                var s = e.get(a);
                if (s !== void 0) {
                  var u = fa(
                    n.default,
                    n.share
                  );
                  if (u !== "none" && (ri(
                    t,
                    a,
                    u,
                    null,
                    !1
                  ) ? (u = t.stateNode, s.paired = u, u.paired = s, pi(t, n.onShare)) : In(t.child, !1)), e.delete(a), e.size === 0) break;
                }
              }
            }
            D0(t);
          }
          t = t.sibling;
        }
    }
  }
  function k0(t) {
    if (t.tag === 30) {
      var e = t.memoizedProps, n = ca(e, t.stateNode), a = an !== null ? an.get(n) : void 0, s = fa(
        e.default,
        a !== void 0 ? e.share : e.exit
      );
      s !== "none" && (ri(t, n, s, null, !1) ? a !== void 0 ? (s = t.stateNode, a.paired = s, s.paired = a, an.delete(n), pi(t, e.onShare)) : pi(t, e.onExit) : In(t.child, !1)), an !== null && D0(t);
    } else if ((t.subtreeFlags & 33554432) !== 0)
      for (t = t.child; t !== null; )
        k0(t), t = t.sibling;
    else
      an !== null && D0(t);
  }
  function a1(t) {
    for (t = t.child; t !== null; ) {
      if (t.tag === 30) {
        var e = t.memoizedProps, n = ca(e, t.stateNode);
        e = fa(e.default, e.update), t.flags &= -5, e !== "none" && ri(
          t,
          n,
          e,
          t.memoizedState = [],
          !1
        );
      } else
        (t.subtreeFlags & 33554432) !== 0 && a1(t);
      t = t.sibling;
    }
  }
  function B0(t) {
    if ((t.subtreeFlags & 18874368) !== 0)
      for (t = t.child; t !== null; ) {
        if (t.tag !== 22 || t.memoizedState === null) {
          if (t.tag === 30 && (t.flags & 18874368) !== 0) {
            var e = t.stateNode;
            e.paired !== null && (e.paired = null, In(t.child, !1));
          }
          B0(t);
        }
        t = t.sibling;
      }
  }
  function nr(t) {
    if (t.tag === 30)
      t.stateNode.paired = null, In(t.child, !1), B0(t);
    else if ((t.subtreeFlags & 33554432) !== 0)
      for (t = t.child; t !== null; )
        nr(t), t = t.sibling;
    else B0(t);
  }
  function l1(t) {
    for (t = t.child; t !== null; )
      t.tag === 30 ? In(t.child, !1) : (t.subtreeFlags & 33554432) !== 0 && l1(t), t = t.sibling;
  }
  function j0(t, e, n, a, s, u, d) {
    for (var v = !1; e !== null; ) {
      if (e.tag === 5) {
        var T = e.stateNode;
        if (u !== null && Ve < u.length) {
          var D = u[Ve], q = mc(T);
          (D.view || q.view) && (v = !0);
          var L;
          if (L = (t.flags & 4) === 0)
            if (q.clip) L = !0;
            else {
              L = D.rect;
              var R = q.rect;
              L = L.y !== R.y || L.x !== R.x || L.height !== R.height || L.width !== R.width;
            }
          L && (t.flags |= 4), q.abs ? q = !D.abs : (D = D.rect, q = q.rect, q = D.height !== q.height || D.width !== q.width), q && (t.flags |= 32);
        } else t.flags |= 32;
        (t.flags & 4) !== 0 && e2(
          T,
          Ve === 0 ? n : n + "_" + Ve,
          s
        ), v && (t.flags & 4) !== 0 || (Fn === null && (Fn = []), Fn.push(
          T,
          Ve === 0 ? a : a + "_" + Ve,
          e.memoizedProps
        )), Ve++;
      } else (e.tag !== 22 || e.memoizedState === null) && (e.tag === 30 && d ? t.flags |= e.flags & 32 : j0(
        t,
        e.child,
        n,
        a,
        s,
        u,
        d
      ) && (v = !0));
      e = e.sibling;
    }
    return v;
  }
  function i1(t, e) {
    for (t = t.child; t !== null; ) {
      if (t.tag === 30) {
        var n = t.memoizedProps, a = t.stateNode, s = ca(n, a), u = fa(n.default, n.update), d;
        d = t.memoizedState, t.memoizedState = null, a = t;
        var v = t.child;
        Ve = 0, s = j0(
          a,
          v,
          s,
          s,
          u,
          d,
          !1
        ), (t.flags & 4) !== 0 && s && pi(t, n.onUpdate);
      } else
        (t.subtreeFlags & 33554432) !== 0 && i1(t);
      t = t.sibling;
    }
  }
  var be = !1, Dt = !1, Wn = !1, U0 = !1, o1 = typeof WeakSet == "function" ? WeakSet : Set, we = null, $n = !1, yo = !1, ar = !1, G0 = !1;
  function jp(t, e, n) {
    if (t = t.containerInfo, uc = Ai, t = ch(t), Tu(t)) {
      if ("selectionStart" in t)
        var a = {
          start: t.selectionStart,
          end: t.selectionEnd
        };
      else
        t: {
          a = (a = t.ownerDocument) && a.defaultView || window;
          var s = a.getSelection && a.getSelection();
          if (s && s.rangeCount !== 0) {
            a = s.anchorNode;
            var u = s.anchorOffset, d = s.focusNode;
            s = s.focusOffset;
            try {
              a.nodeType, d.nodeType;
            } catch {
              a = null;
              break t;
            }
            var v = 0, T = -1, D = -1, q = 0, L = 0, R = t, G = null;
            e: for (; ; ) {
              for (var W; R !== a || u !== 0 && R.nodeType !== 3 || (T = v + u), R !== d || s !== 0 && R.nodeType !== 3 || (D = v + s), R.nodeType === 3 && (v += R.nodeValue.length), (W = R.firstChild) !== null; )
                G = R, R = W;
              for (; ; ) {
                if (R === t) break e;
                if (G === a && ++q === u && (T = v), G === d && ++L === s && (D = v), (W = R.nextSibling) !== null) break;
                R = G, G = R.parentNode;
              }
              R = W;
            }
            a = T === -1 || D === -1 ? null : { start: T, end: D };
          } else a = null;
        }
      a = a || { start: 0, end: 0 };
    } else a = null;
    for (cc = { focusedElem: t, selectionRange: a }, Ai = !1, n = (n & 335544064) === n, we = e, e = n ? 9270 : 1024; we !== null; ) {
      if (t = we, n && (a = t.deletions, a !== null))
        for (u = 0; u < a.length; u++)
          n && k0(a[u]);
      if (t.alternate === null && (t.flags & 2) !== 0)
        n && t1(t), lr(n);
      else {
        if (t.tag === 22) {
          if (a = t.alternate, t.memoizedState !== null) {
            a !== null && a.memoizedState === null && n && k0(a), lr(n);
            continue;
          } else if (a !== null && a.memoizedState !== null) {
            n && t1(t), lr(n);
            continue;
          }
        }
        a = t.child, (t.subtreeFlags & e) !== 0 && a !== null ? (a.return = t, we = a) : (n && a1(t), lr(n));
      }
    }
    an = null;
  }
  function lr(t) {
    for (; we !== null; ) {
      var e = we, n = t, a = e.alternate, s = e.flags;
      switch (e.tag) {
        case 0:
        case 11:
        case 15:
          break;
        case 1:
          if ((s & 1024) !== 0 && a !== null) {
            n = void 0, s = a.memoizedProps, a = a.memoizedState;
            var u = e.stateNode;
            try {
              var d = El(
                e.type,
                s
              );
              n = u.getSnapshotBeforeUpdate(
                d,
                a
              ), u.__reactInternalSnapshotBeforeUpdate = n;
            } catch (v) {
              Gt(e, e.return, v);
            }
          }
          break;
        case 3:
          if ((s & 1024) !== 0) {
            if (a = e.stateNode.containerInfo, n = a.nodeType, n === 9)
              yc(a);
            else if (n === 1)
              switch (a.nodeName) {
                case "HEAD":
                case "HTML":
                case "BODY":
                  yc(a);
                  break;
                default:
                  a.textContent = "";
              }
          }
          break;
        case 5:
        case 26:
        case 27:
        case 6:
        case 4:
        case 17:
          break;
        case 30:
          n && a !== null && (n = ca(
            a.memoizedProps,
            a.stateNode
          ), s = e.memoizedProps, s = fa(s.default, s.update), s !== "none" && ri(
            a,
            n,
            s,
            a.memoizedState = [],
            !0
          ));
          break;
        default:
          if ((s & 1024) !== 0) throw Error(o(163));
      }
      if (a = e.sibling, a !== null) {
        a.return = e.return, we = a;
        break;
      }
      we = e.return;
    }
  }
  function s1(t, e, n) {
    var a = n.flags;
    switch (n.tag) {
      case 0:
      case 11:
      case 15:
        Pn(t, n), a & 4 && go(5, n);
        break;
      case 1:
        if (Pn(t, n), a & 4)
          if (t = n.stateNode, e === null)
            try {
              t.componentDidMount();
            } catch (d) {
              Gt(n, n.return, d);
            }
          else {
            var s = El(
              n.type,
              e.memoizedProps
            );
            e = e.memoizedState;
            try {
              t.componentDidUpdate(
                s,
                e,
                t.__reactInternalSnapshotBeforeUpdate
              );
            } catch (d) {
              Gt(
                n,
                n.return,
                d
              );
            }
          }
        a & 64 && Fd(n), a & 512 && Jn(n, n.return);
        break;
      case 3:
        if (Pn(t, n), a & 64 && (t = n.updateQueue, t !== null)) {
          if (e = null, n.child !== null)
            switch (n.child.tag) {
              case 27:
              case 5:
                e = n.child.stateNode;
                break;
              case 1:
                e = n.child.stateNode;
            }
          try {
            Gh(t, e);
          } catch (d) {
            Gt(n, n.return, d);
          }
        }
        break;
      case 27:
        e === null && a & 4 && Pd(n);
      case 26:
      case 5:
        Pn(t, n), e === null && a & 4 && N0(n), a & 512 && Jn(n, n.return);
        break;
      case 12:
        Pn(t, n);
        break;
      case 31:
        Pn(t, n), a & 4 && f1(t, n);
        break;
      case 13:
        Pn(t, n), a & 4 && h1(t, n), a & 64 && (t = n.memoizedState, t !== null && (t = t.dehydrated, t !== null && (n = Jp.bind(
          null,
          n
        ), z5(t, n))));
        break;
      case 22:
        if (a = n.memoizedState !== null || be, !a) {
          var u = e !== null && e.memoizedState !== null || Dt;
          e = be, s = Dt, be = a, (Dt = u) && !s ? (a = 2, (n.subtreeFlags & 8772) !== 0 && (a |= 1), Rn(
            t,
            n,
            a
          )) : Pn(t, n), be = e, Dt = s;
        }
        break;
      case 30:
        Pn(t, n), a & 512 && Jn(n, n.return);
        break;
      case 7:
        a & 512 && Jn(n, n.return);
      default:
        Pn(t, n);
    }
  }
  function q0(t, e) {
    for (t = t.child; t !== null; )
      r1(t, e), t = t.sibling;
  }
  function r1(t, e) {
    switch (t.tag) {
      case 5:
      case 26:
        try {
          var n = t.stateNode;
          if (e) {
            var a = n.style;
            typeof a.setProperty == "function" ? a.setProperty("display", "none", "important") : a.display = "none";
          } else {
            var s = t.stateNode, u = t.memoizedProps.style, d = u != null && u.hasOwnProperty("display") ? u.display : null;
            s.style.display = d == null || typeof d == "boolean" ? "" : ("" + d).trim();
          }
        } catch (T) {
          Gt(t, t.return, T);
        }
        H0(t, e);
        break;
      case 6:
        try {
          t.stateNode.nodeValue = e ? "" : t.memoizedProps, zt = !0;
        } catch (T) {
          Gt(t, t.return, T);
        }
        break;
      case 18:
        try {
          var v = t.stateNode;
          e ? t2(v, !0) : t2(t.stateNode, !1);
        } catch (T) {
          Gt(t, t.return, T);
        }
        break;
      case 22:
      case 23:
        t.memoizedState === null && q0(t, e);
        break;
      default:
        q0(t, e);
    }
  }
  function H0(t, e) {
    if (t.subtreeFlags & 67108864)
      for (t = t.child; t !== null; ) {
        t: {
          var n = t, a = e;
          switch (n.tag) {
            case 4:
              r1(n, a);
              break t;
            case 22:
              n.memoizedState === null && H0(n, a);
              break t;
            default:
              H0(n, a);
          }
        }
        t = t.sibling;
      }
  }
  function u1(t) {
    var e = t.alternate;
    e !== null && (t.alternate = null, u1(e)), t.child = null, t.deletions = null, t.sibling = null, t.tag === 5 && (e = t.stateNode, e !== null && us(e)), t.stateNode = null, t.return = null, t.dependencies = null, t.memoizedProps = null, t.memoizedState = null, t.pendingProps = null, t.stateNode = null, t.updateQueue = null;
  }
  var Pt = null, Xe = !1;
  function zn(t, e, n) {
    for (n = n.child; n !== null; )
      c1(t, e, n), n = n.sibling;
  }
  function c1(t, e, n) {
    if ($e && typeof $e.onCommitFiberUnmount == "function")
      try {
        $e.onCommitFiberUnmount(qi, n);
      } catch {
      }
    switch (n.tag) {
      case 26:
        Dt || Oe(n, e), zn(
          t,
          e,
          n
        ), n.memoizedState ? n.memoizedState.count-- : n.stateNode && !Dt && (n = n.stateNode, n.parentNode.removeChild(n));
        break;
      case 27:
        Dt || Oe(n, e), po(n);
        var a = Pt, s = Xe;
        Wa(n.type) && (Pt = n.stateNode, Xe = !1), zn(
          t,
          e,
          n
        ), m2(
          n.stateNode,
          n.type,
          n.memoizedProps
        ), Pt = a, Xe = s;
        break;
      case 5:
        Dt || Oe(n, e), po(n);
      case 6:
        if (n.tag === 6 && po(n), a = Pt, s = Xe, Pt = null, zn(
          t,
          e,
          n
        ), Pt = a, Xe = s, Pt !== null)
          if (Xe)
            try {
              (Pt.nodeType === 9 ? Pt.body : Pt.nodeName === "HTML" ? Pt.ownerDocument.body : Pt).removeChild(n.stateNode), zt = !0;
            } catch (u) {
              Gt(
                n,
                e,
                u
              );
            }
          else
            try {
              Pt.removeChild(n.stateNode), zt = !0;
            } catch (u) {
              Gt(
                n,
                e,
                u
              );
            }
        break;
      case 18:
        Pt !== null && (Xe ? (t = Pt, P1(
          t.nodeType === 9 ? t.body : t.nodeName === "HTML" ? t.ownerDocument.body : t,
          n.stateNode
        ), Oi(t)) : P1(Pt, n.stateNode));
        break;
      case 4:
        a = Pt, s = Xe, Pt = n.stateNode.containerInfo, Xe = !0, zn(
          t,
          e,
          n
        ), Pt = a, Xe = s;
        break;
      case 0:
      case 11:
      case 14:
      case 15:
        Xa(2, n, e), Dt || Xa(4, n, e), zn(
          t,
          e,
          n
        );
        break;
      case 1:
        Dt || (Oe(n, e), a = n.stateNode, typeof a.componentWillUnmount == "function" && Id(
          n,
          e,
          a
        )), zn(
          t,
          e,
          n
        );
        break;
      case 21:
        zn(
          t,
          e,
          n
        );
        break;
      case 22:
        Dt = (a = Dt) || n.memoizedState !== null, zn(
          t,
          e,
          n
        ), Dt = a;
        break;
      case 30:
        Oe(n, e), zn(
          t,
          e,
          n
        );
        break;
      case 7:
        Dt || Oe(n, e), zn(
          t,
          e,
          n
        );
        break;
      default:
        zn(
          t,
          e,
          n
        );
    }
  }
  function f1(t, e) {
    if (e.memoizedState === null && (t = e.alternate, t !== null && (t = t.memoizedState, t !== null))) {
      t = t.dehydrated;
      try {
        Oi(t);
      } catch (n) {
        Gt(e, e.return, n);
      }
    }
  }
  function h1(t, e) {
    if (e.memoizedState === null && (t = e.alternate, t !== null && (t = t.memoizedState, t !== null && (t = t.dehydrated, t !== null))))
      try {
        Oi(t);
      } catch (n) {
        Gt(e, e.return, n);
      }
  }
  function Up(t) {
    switch (t.tag) {
      case 31:
      case 13:
      case 19:
        var e = t.stateNode;
        return e === null && (e = t.stateNode = new o1()), e;
      case 22:
        return t = t.stateNode, e = t._retryCache, e === null && (e = t._retryCache = new o1()), e;
      default:
        throw Error(o(435, t.tag));
    }
  }
  function ir(t, e) {
    var n = Up(t);
    e.forEach(function(a) {
      if (!n.has(a)) {
        n.add(a);
        var s = Fp.bind(null, t, a);
        a.then(s, s);
      }
    });
  }
  function Ue(t, e, n) {
    var a = e.deletions;
    if (a !== null)
      for (var s = 0; s < a.length; s++) {
        var u = a[s], d = t, v = e, T = v;
        t: for (; T !== null; ) {
          switch (T.tag) {
            case 27:
              if (Wa(T.type)) {
                Pt = T.stateNode, Xe = !1;
                break t;
              }
              break;
            case 5:
              Pt = T.stateNode, Xe = !1;
              break t;
            case 3:
            case 4:
              Pt = T.stateNode.containerInfo, Xe = !0;
              break t;
          }
          T = T.return;
        }
        if (Pt === null) throw Error(o(160));
        c1(d, v, u), Pt = null, Xe = !1, d = u.alternate, d !== null && (d.return = null), u.return = null;
      }
    if (e.subtreeFlags & 13886)
      for (e = e.child; e !== null; )
        d1(e, t, n), e = e.sibling;
  }
  var Cn = null;
  function d1(t, e, n) {
    var a = t.alternate, s = t.flags;
    switch (t.tag) {
      case 0:
      case 11:
      case 14:
      case 15:
        if (s & 4 && (a = t.updateQueue, a = a !== null ? a.events : null, a !== null))
          for (var u = 0; u < a.length; u++) {
            var d = a[u];
            d.ref.impl = d.nextImpl;
          }
        Ue(e, t, n), Ge(t), s & 4 && (Xa(3, t, t.return), go(3, t), Xa(5, t, t.return));
        break;
      case 1:
        Ue(e, t, n), Ge(t), s & 512 && (Dt || a === null || Oe(a, a.return)), s & 64 && be && (t = t.updateQueue, t !== null && (e = t.callbacks, e !== null && (n = t.shared.hiddenCallbacks, t.shared.hiddenCallbacks = n === null ? e : n.concat(e))));
        break;
      case 26:
        if (u = Cn, Ue(e, t, n), Ge(t), s & 512 && (Dt || a === null || Oe(a, a.return)), s & 4)
          if (s = a !== null ? a.memoizedState : null, n = t.memoizedState, a === null)
            if (n === null)
              if (t.stateNode === null)
                if (be)
                  t.stateNode = I1(
                    t.type,
                    t.memoizedProps,
                    e.containerInfo,
                    t
                  );
                else {
                  t: {
                    e = t.type, n = t.memoizedProps, s = u.ownerDocument || u;
                    e: switch (e) {
                      case "title":
                        a = s.getElementsByTagName("title")[0], (!a || a[Yi] || a[Se] || a.namespaceURI === "http://www.w3.org/2000/svg" || a.hasAttribute("itemprop")) && (a = s.createElement(e), s.head.insertBefore(
                          a,
                          s.querySelector("head > title")
                        )), Ne(a, e, n), a[Se] = t, ve(a), e = a;
                        break t;
                      case "link":
                        if (u = b2(
                          "link",
                          "href",
                          s
                        ).get(e + (n.href || ""))) {
                          for (d = 0; d < u.length; d++)
                            if (a = u[d], a.getAttribute("href") === (n.href == null || n.href === "" ? null : n.href) && a.getAttribute("rel") === (n.rel == null ? null : n.rel) && a.getAttribute("title") === (n.title == null ? null : n.title) && a.getAttribute("crossorigin") === (n.crossOrigin == null ? null : n.crossOrigin)) {
                              u.splice(d, 1);
                              break e;
                            }
                        }
                        a = s.createElement(e), Ne(a, e, n), s.head.appendChild(a);
                        break;
                      case "meta":
                        if (u = b2(
                          "meta",
                          "content",
                          s
                        ).get(e + (n.content || ""))) {
                          for (d = 0; d < u.length; d++)
                            if (a = u[d], a.getAttribute("content") === (n.content == null ? null : "" + n.content) && a.getAttribute("name") === (n.name == null ? null : n.name) && a.getAttribute("property") === (n.property == null ? null : n.property) && a.getAttribute("http-equiv") === (n.httpEquiv == null ? null : n.httpEquiv) && a.getAttribute("charset") === (n.charSet == null ? null : n.charSet)) {
                              u.splice(d, 1);
                              break e;
                            }
                        }
                        a = s.createElement(e), Ne(a, e, n), s.head.appendChild(a);
                        break;
                      default:
                        throw Error(o(468, e));
                    }
                    a[Se] = t, ve(a), e = a;
                  }
                  t.stateNode = e;
                }
              else
                be || Tc(u, t.type, t.stateNode);
            else
              t.stateNode = x2(
                u,
                n,
                t.memoizedProps
              );
          else
            s !== n ? (s === null ? (e = a.stateNode, e === null || Dt || e.parentNode.removeChild(e)) : s.count--, n === null ? be || Tc(u, t.type, t.stateNode) : x2(u, n, t.memoizedProps)) : n === null && t.stateNode !== null && z0(
              t,
              t.memoizedProps,
              a.memoizedProps
            );
        break;
      case 27:
        Ue(e, t, n), Ge(t), s & 512 && (Dt || a === null || Oe(a, a.return)), a !== null && s & 4 && z0(
          t,
          t.memoizedProps,
          a.memoizedProps
        );
        break;
      case 5:
        if (u = Wn, Wn = !1, Ue(e, t, n), Wn = u, Ge(t), s & 512 && (Dt || a === null || Oe(a, a.return)), t.flags & 32) {
          e = t.stateNode;
          try {
            Xl(e, ""), zt = !0;
          } catch (q) {
            Gt(t, t.return, q);
          }
        }
        s & 4 && t.stateNode != null && (e = t.memoizedProps, z0(
          t,
          e,
          a !== null ? a.memoizedProps : e
        )), s & 1024 && (U0 = !0);
        break;
      case 6:
        if (Ue(e, t, n), Ge(t), s & 4) {
          if (t.stateNode === null)
            throw Error(o(162));
          e = t.memoizedProps, n = t.stateNode;
          try {
            n.nodeValue = e, zt = !0;
          } catch (q) {
            Gt(t, t.return, q);
          }
        }
        break;
      case 3:
        if (zt = !1, br = null, u = Cn, Cn = Ao(e.containerInfo), Ue(e, t, n), Cn = u, Ge(t), s & 4 && a !== null && a.memoizedState.isDehydrated)
          try {
            Oi(e.containerInfo);
          } catch (q) {
            Gt(t, t.return, q);
          }
        U0 && (U0 = !1, m1(t)), zt = !1;
        break;
      case 4:
        s = Wn, Wn = be, a = kf(), u = Cn, Cn = Ao(
          t.stateNode.containerInfo
        ), Ue(e, t, n), Ge(t), Cn = u, zt && yo && (ar = !0), zt = a, Wn = s;
        break;
      case 12:
        Ue(e, t, n), Ge(t);
        break;
      case 31:
        Ue(e, t, n), Ge(t), s & 4 && (e = t.updateQueue, e !== null && (t.updateQueue = null, ir(t, e)));
        break;
      case 13:
        Ue(e, t, n), Ge(t), t.child.flags & 8192 && t.memoizedState !== null != (a !== null && a.memoizedState !== null) && (rr = We()), s & 4 && (e = t.updateQueue, e !== null && (t.updateQueue = null, ir(t, e)));
        break;
      case 22:
        u = t.memoizedState !== null, d = a !== null && a.memoizedState !== null;
        var v = be, T = Dt, D = Wn;
        be = v || u, Wn = D || u, Dt = T || d, Ue(e, t, n), Dt = T, Wn = D, be = v, Ge(t), s & 8192 && (e = t.stateNode, e._visibility = u ? e._visibility & -2 : e._visibility | 1, !u || a === null || d || be || Dt || (e = d || Dt, n = be, a = Dt, be = u || be, Dt = e, Za(t, 2), be = n, Dt = a), !u && Wn || q0(t, u)), s & 4 && (e = t.updateQueue, e !== null && (n = e.retryQueue, n !== null && (e.retryQueue = null, ir(t, n))));
        break;
      case 19:
        Ue(e, t, n), Ge(t), s & 4 && (e = t.updateQueue, e !== null && (t.updateQueue = null, ir(t, e)));
        break;
      case 30:
        s & 512 && (Dt || a === null || Oe(a, a.return)), s = kf(), u = yo, d = (n & 335544064) === n, v = t.memoizedProps, yo = d && fa(
          v.default,
          v.update
        ) !== "none", Ue(e, t, n), Ge(t), d && a !== null && zt && (t.flags |= 4), yo = u, zt = s;
        break;
      case 21:
        break;
      case 7:
        s & 512 && (Dt || a === null || Oe(a, a.return)), a && a.stateNode !== null && (a.stateNode._fragmentFiber = t);
      default:
        Ue(e, t, n), Ge(t);
    }
  }
  function Ge(t) {
    var e = t.flags;
    if (e & 2) {
      try {
        for (var n, a = t.return; a !== null; ) {
          if ($d(a)) {
            n = a;
            break;
          }
          a = a.return;
        }
        a = null;
        for (var s = t.return; s !== null; ) {
          if (O0(s)) {
            var u = s.stateNode;
            a === null ? a = [u] : a.push(u);
          }
          if (A0(s)) break;
          s = s.return;
        }
        var d = a;
        if (n == null) throw Error(o(160));
        switch (n.tag) {
          case 27:
            var v = n.stateNode, T = C0(t);
            Ps(
              t,
              T,
              v,
              d
            );
            break;
          case 5:
            var D = n.stateNode;
            n.flags & 32 && (Xl(D, ""), n.flags &= -33);
            var q = C0(t);
            Ps(
              t,
              q,
              D,
              d
            );
            break;
          case 3:
          case 4:
            var L = n.stateNode.containerInfo, R = C0(t);
            R0(
              t,
              R,
              L,
              d
            );
            break;
          default:
            throw Error(o(161));
        }
      } catch (G) {
        Gt(t, t.return, G);
      }
      t.flags &= -3;
    }
    e & 4096 && (t.flags &= -4097);
  }
  function m1(t) {
    if (t.subtreeFlags & 1024)
      for (t = t.child; t !== null; ) {
        var e = t;
        m1(e), e.tag === 5 && e.flags & 1024 && (e = e.stateNode, Ai = !0, e.reset(), Ai = !1), t = t.sibling;
      }
  }
  function ui(t, e) {
    if (e.subtreeFlags & 9270)
      for (e = e.child; e !== null; )
        g1(e, t), e = e.sibling;
    else i1(e);
  }
  function g1(t, e) {
    var n = t.alternate;
    if (n === null) _0(t, !1);
    else
      switch (t.tag) {
        case 3:
          if (G0 = $n = !1, e1(), ui(e, t), !$n && !ar) {
            if (t = Fn, t !== null)
              for (var a = 0; a < t.length; a += 3) {
                n = t[a];
                var s = t[a + 1];
                n2(n, t[a + 2]), n = n.ownerDocument.documentElement, n !== null && n.animate(
                  { opacity: [0, 0], pointerEvents: ["none", "none"] },
                  {
                    duration: 0,
                    fill: "forwards",
                    pseudoElement: "::view-transition-group(" + s + ")"
                  }
                );
              }
            t = e.containerInfo, t = t.nodeType === 9 ? t.documentElement : t.ownerDocument.documentElement, t !== null && t.style.viewTransitionName === "" && (t.style.viewTransitionName = "none", t.animate(
              { opacity: [0, 0], pointerEvents: ["none", "none"] },
              {
                duration: 0,
                fill: "forwards",
                pseudoElement: "::view-transition-group(root)"
              }
            ), t.animate(
              { width: [0, 0], height: [0, 0] },
              {
                duration: 0,
                fill: "forwards",
                pseudoElement: "::view-transition"
              }
            )), G0 = !0;
          }
          Fn = null;
          break;
        case 5:
          ui(e, t);
          break;
        case 4:
          a = $n, $n = !1, ui(e, t), $n && (ar = !0), $n = a;
          break;
        case 22:
          t.memoizedState === null && (n.memoizedState !== null ? _0(t, !1) : ui(e, t));
          break;
        case 30:
          a = $n, s = e1(), $n = !1, ui(e, t), $n && (t.flags |= 4);
          var u = t.memoizedProps, d = t.stateNode;
          e = ca(u, d), d = ca(n.memoizedProps, d);
          var v = fa(u.default, u.update);
          v === "none" ? e = !1 : (u = n.memoizedState, n.memoizedState = null, n = t.child, Ve = 0, e = j0(
            t,
            n,
            e,
            d,
            v,
            u,
            !0
          ), Ve !== (u === null ? 0 : u.length) && (t.flags |= 32)), (t.flags & 4) !== 0 && e ? (pi(
            t,
            t.memoizedProps.onUpdate
          ), Fn = s) : s !== null && (s.push.apply(s, Fn), Fn = s), $n = (t.flags & 32) !== 0 ? !0 : a;
          break;
        default:
          ui(e, t);
      }
  }
  function Pn(t, e) {
    if (e.subtreeFlags & 8772)
      for (e = e.child; e !== null; )
        s1(t, e.alternate, e), e = e.sibling;
  }
  function Za(t, e) {
    for (t = t.child; t !== null; ) {
      var n = t, a = e;
      switch (n.tag) {
        case 0:
        case 11:
        case 14:
        case 15:
          Xa(4, n, n.return), Za(
            n,
            a
          );
          break;
        case 1:
          Oe(n, n.return);
          var s = n.stateNode;
          typeof s.componentWillUnmount == "function" && Id(
            n,
            n.return,
            s
          ), Za(
            n,
            a
          );
          break;
        case 27:
          (a & 2) !== 0 && m2(
            n.stateNode,
            n.type,
            n.memoizedProps
          );
        case 5:
          Oe(n, n.return), n.tag !== 5 && n.tag !== 27 || po(n), Za(
            n,
            a
          );
          break;
        case 6:
          po(n);
          break;
        case 26:
          Oe(n, n.return), s = n.stateNode, n.memoizedState !== null || s === null || Dt || s.parentNode.removeChild(s), Za(
            n,
            a
          );
          break;
        case 22:
          n.memoizedState === null && Za(
            n,
            a
          );
          break;
        case 30:
          Oe(n, n.return), Za(
            n,
            a
          );
          break;
        case 7:
          Oe(n, n.return);
        default:
          Za(
            n,
            a
          );
      }
      t = t.sibling;
    }
  }
  function Rn(t, e, n) {
    for (n = (e.subtreeFlags & 8772) !== 0 ? n : n & -2, e = e.child; e !== null; ) {
      var a = e.alternate, s = t, u = e, d = u.flags, v = (n & 1) !== 0;
      switch (u.tag) {
        case 0:
        case 11:
        case 15:
          Rn(
            s,
            u,
            n
          ), go(4, u);
          break;
        case 1:
          if (Rn(
            s,
            u,
            n
          ), a = u, s = a.stateNode, typeof s.componentDidMount == "function")
            try {
              s.componentDidMount();
            } catch (q) {
              Gt(a, a.return, q);
            }
          if (a = u, s = a.updateQueue, s !== null) {
            var T = a.stateNode;
            try {
              var D = s.shared.hiddenCallbacks;
              if (D !== null)
                for (s.shared.hiddenCallbacks = null, s = 0; s < D.length; s++)
                  Uh(D[s], T);
            } catch (q) {
              Gt(a, a.return, q);
            }
          }
          v && d & 64 && Fd(u), Jn(u, u.return);
          break;
        case 27:
          (n & 2) !== 0 && Pd(u);
        case 5:
          u.tag !== 5 && u.tag !== 27 || Wd(u), Rn(
            s,
            u,
            n
          ), v && a === null && d & 4 && N0(u), Jn(u, u.return);
          break;
        case 6:
          Wd(u);
          break;
        case 26:
          T = u.stateNode, u.memoizedState !== null || T === null || be || Tc(
            Ao(T.ownerDocument),
            u.type,
            T
          ), Rn(
            s,
            u,
            n
          ), v && a === null && d & 4 && N0(u), Jn(u, u.return);
          break;
        case 12:
          Rn(
            s,
            u,
            n
          );
          break;
        case 31:
          Rn(
            s,
            u,
            n
          ), v && d & 4 && f1(s, u);
          break;
        case 13:
          Rn(
            s,
            u,
            n
          ), v && d & 4 && h1(s, u);
          break;
        case 22:
          u.memoizedState === null && Rn(
            s,
            u,
            n
          ), Jn(u, u.return);
          break;
        case 30:
          Rn(
            s,
            u,
            n
          ), Jn(u, u.return);
          break;
        case 7:
          Jn(u, u.return);
        default:
          Rn(
            s,
            u,
            n
          );
      }
      e = e.sibling;
    }
  }
  function L0(t, e) {
    var n = null;
    t !== null && t.memoizedState !== null && t.memoizedState.cachePool !== null && (n = t.memoizedState.cachePool.pool), t = null, e.memoizedState !== null && e.memoizedState.cachePool !== null && (t = e.memoizedState.cachePool.pool), t !== n && (t != null && t.refCount++, n != null && eo(n));
  }
  function Y0(t, e) {
    t = null, e.alternate !== null && (t = e.alternate.memoizedState.cache), e = e.memoizedState.cache, e !== t && (e.refCount++, t != null && eo(t));
  }
  function xn(t, e, n, a) {
    var s = (n & 335544064) === n;
    if (e.subtreeFlags & (s ? 10262 : 10256))
      for (e = e.child; e !== null; )
        p1(
          t,
          e,
          n,
          a
        ), e = e.sibling;
    else s && l1(e);
  }
  function p1(t, e, n, a) {
    var s = (n & 335544064) === n;
    s && e.alternate === null && e.return !== null && e.return.alternate !== null && nr(e);
    var u = e.flags;
    switch (e.tag) {
      case 0:
      case 11:
      case 15:
        xn(
          t,
          e,
          n,
          a
        ), u & 2048 && go(9, e);
        break;
      case 1:
        xn(
          t,
          e,
          n,
          a
        );
        break;
      case 3:
        xn(
          t,
          e,
          n,
          a
        ), s && G0 && (t = t.containerInfo, t = t.nodeType === 9 ? t.body : t.nodeName === "HTML" ? t.ownerDocument.body : t, t.style.viewTransitionName === "root" && (t.style.viewTransitionName = ""), t = t.ownerDocument.documentElement, t !== null && t.style.viewTransitionName === "none" && (t.style.viewTransitionName = "")), u & 2048 && (u = null, e.alternate !== null && (u = e.alternate.memoizedState.cache), e = e.memoizedState.cache, e !== u && (e.refCount++, u != null && eo(u)));
        break;
      case 12:
        if (u & 2048) {
          xn(
            t,
            e,
            n,
            a
          ), u = e.stateNode;
          try {
            var d = e.memoizedProps, v = d.id, T = d.onPostCommit;
            typeof T == "function" && T(
              v,
              e.alternate === null ? "mount" : "update",
              u.passiveEffectDuration,
              -0
            );
          } catch (D) {
            Gt(e, e.return, D);
          }
        } else
          xn(
            t,
            e,
            n,
            a
          );
        break;
      case 31:
        xn(
          t,
          e,
          n,
          a
        );
        break;
      case 13:
        xn(
          t,
          e,
          n,
          a
        );
        break;
      case 23:
        break;
      case 22:
        d = e.stateNode, v = e.alternate, e.memoizedState !== null ? (s && v !== null && v.memoizedState === null && nr(v), d._visibility & 2 ? xn(
          t,
          e,
          n,
          a
        ) : vo(
          t,
          e
        )) : (s && v !== null && v.memoizedState !== null && nr(e), d._visibility & 2 ? xn(
          t,
          e,
          n,
          a
        ) : (d._visibility |= 2, ci(
          t,
          e,
          n,
          a,
          (e.subtreeFlags & 10256) !== 0 || !1
        ))), u & 2048 && L0(v, e);
        break;
      case 24:
        xn(
          t,
          e,
          n,
          a
        ), u & 2048 && Y0(e.alternate, e);
        break;
      case 30:
        s && (u = e.alternate, u !== null && (In(u.child, !0), In(e.child, !0))), xn(
          t,
          e,
          n,
          a
        );
        break;
      default:
        xn(
          t,
          e,
          n,
          a
        );
    }
  }
  function ci(t, e, n, a, s) {
    for (s = s && ((e.subtreeFlags & 10256) !== 0 || !1), e = e.child; e !== null; ) {
      var u = t, d = e, v = n, T = a, D = d.flags;
      switch (d.tag) {
        case 0:
        case 11:
        case 15:
          ci(
            u,
            d,
            v,
            T,
            s
          ), go(8, d);
          break;
        case 23:
          break;
        case 22:
          var q = d.stateNode;
          d.memoizedState !== null ? q._visibility & 2 ? ci(
            u,
            d,
            v,
            T,
            s
          ) : vo(
            u,
            d
          ) : (q._visibility |= 2, ci(
            u,
            d,
            v,
            T,
            s
          )), s && D & 2048 && L0(
            d.alternate,
            d
          );
          break;
        case 24:
          ci(
            u,
            d,
            v,
            T,
            s
          ), s && D & 2048 && Y0(d.alternate, d);
          break;
        default:
          ci(
            u,
            d,
            v,
            T,
            s
          );
      }
      e = e.sibling;
    }
  }
  function vo(t, e) {
    if (e.subtreeFlags & 10256)
      for (e = e.child; e !== null; ) {
        var n = t, a = e, s = a.flags;
        switch (a.tag) {
          case 22:
            vo(n, a), s & 2048 && L0(
              a.alternate,
              a
            );
            break;
          case 24:
            vo(n, a), s & 2048 && Y0(a.alternate, a);
            break;
          default:
            vo(n, a);
        }
        e = e.sibling;
      }
  }
  var Al = 8192;
  function Ol(t, e, n) {
    if (t.subtreeFlags & Al)
      for (t = t.child; t !== null; )
        y1(
          t,
          e,
          n
        ), t = t.sibling;
  }
  function y1(t, e, n) {
    switch (t.tag) {
      case 26:
        Ol(
          t,
          e,
          n
        ), t.flags & Al && (t.memoizedState !== null ? V5(
          n,
          Cn,
          t.memoizedState,
          t.memoizedProps
        ) : (t = t.stateNode, (e & 335544128) === e && T2(n, t)));
        break;
      case 5:
        Ol(
          t,
          e,
          n
        ), t.flags & Al && (t = t.stateNode, (e & 335544128) === e && T2(n, t));
        break;
      case 3:
      case 4:
        var a = Cn;
        Cn = Ao(t.stateNode.containerInfo), Ol(
          t,
          e,
          n
        ), Cn = a;
        break;
      case 22:
        t.memoizedState === null && (a = t.alternate, a !== null && a.memoizedState !== null ? (a = Al, Al = 16777216, Ol(
          t,
          e,
          n
        ), Al = a) : Ol(
          t,
          e,
          n
        ));
        break;
      case 30:
        if ((t.flags & Al) !== 0 && (a = t.memoizedProps.name, a != null && a !== "auto")) {
          var s = t.stateNode;
          s.paired = null, an === null && (an = /* @__PURE__ */ new Map()), an.set(a, s);
        }
        Ol(
          t,
          e,
          n
        );
        break;
      default:
        Ol(
          t,
          e,
          n
        );
    }
  }
  function v1(t) {
    var e = t.alternate;
    if (e !== null && (t = e.child, t !== null)) {
      e.child = null;
      do
        e = t.sibling, t.sibling = null, t = e;
      while (t !== null);
    }
  }
  function xo(t) {
    var e = t.deletions;
    if ((t.flags & 16) !== 0) {
      if (e !== null)
        for (var n = 0; n < e.length; n++) {
          var a = e[n];
          we = a, b1(
            a,
            t
          );
        }
      v1(t);
    }
    if (t.subtreeFlags & 10256)
      for (t = t.child; t !== null; )
        x1(t), t = t.sibling;
  }
  function x1(t) {
    switch (t.tag) {
      case 0:
      case 11:
      case 15:
        xo(t), t.flags & 2048 && Xa(9, t, t.return);
        break;
      case 3:
        xo(t);
        break;
      case 12:
        xo(t);
        break;
      case 22:
        var e = t.stateNode;
        t.memoizedState !== null && e._visibility & 2 && (t.return === null || t.return.tag !== 13) ? (e._visibility &= -3, or(t)) : xo(t);
        break;
      default:
        xo(t);
    }
  }
  function or(t) {
    var e = t.deletions;
    if ((t.flags & 16) !== 0) {
      if (e !== null)
        for (var n = 0; n < e.length; n++) {
          var a = e[n];
          we = a, b1(
            a,
            t
          );
        }
      v1(t);
    }
    for (t = t.child; t !== null; ) {
      switch (e = t, e.tag) {
        case 0:
        case 11:
        case 15:
          Xa(8, e, e.return), or(e);
          break;
        case 22:
          n = e.stateNode, n._visibility & 2 && (n._visibility &= -3, or(e));
          break;
        default:
          or(e);
      }
      t = t.sibling;
    }
  }
  function b1(t, e) {
    for (; we !== null; ) {
      var n = we;
      switch (n.tag) {
        case 0:
        case 11:
        case 15:
          Xa(8, n, e);
          break;
        case 23:
        case 22:
          if (n.memoizedState !== null && n.memoizedState.cachePool !== null) {
            var a = n.memoizedState.cachePool.pool;
            a != null && a.refCount++;
          }
          break;
        case 24:
          eo(n.memoizedState.cache);
      }
      if (a = n.child, a !== null) a.return = n, we = a;
      else
        t: for (n = t; we !== null; ) {
          a = we;
          var s = a.sibling, u = a.return;
          if (u1(a), a === n) {
            we = null;
            break t;
          }
          if (s !== null) {
            s.return = u, we = s;
            break t;
          }
          we = u;
        }
    }
  }
  var Gp = {
    getCacheForType: function(t) {
      var e = Te(se), n = e.data.get(t);
      return n === void 0 && (n = t(), e.data.set(t, n)), n;
    },
    cacheSignal: function() {
      return Te(se).controller.signal;
    }
  }, qp = typeof WeakMap == "function" ? WeakMap : Map, Rt = 0, Vt = null, xt = null, Mt = 0, Ut = 0, ln = null, Qa = !1, fi = !1, V0 = !1, ba = 0, le = 0, Ka = 0, Nl = 0, sr = 0, on = 0, hi = 0, bo = null, Ze = null, X0 = !1, rr = 0, w1 = 0, ur = 1 / 0, cr = null, Ja = null, te = 0, _n = null, zl = null, ta = 0, Z0 = 0, Q0 = null, M1 = null, di = null, mi = null, gi = null, wo = 0, fr = null;
  function sn() {
    return (Rt & 2) !== 0 && Mt !== 0 ? Mt & -Mt : ot.T !== null ? nc() : Ef();
  }
  function S1() {
    if (on === 0)
      if ((Mt & 536870912) === 0 || vt) {
        var t = is;
        is <<= 1, (is & 3932160) === 0 && (is = 262144), on = t;
      } else on = 536870912;
    return t = Ee.current, t !== null && (t.flags |= 32), on;
  }
  function pi(t, e) {
    if (e != null) {
      var n = t.stateNode, a = n.ref;
      a === null && (a = n.ref = a2(
        ca(t.memoizedProps, n)
      )), mi === null && (mi = []), mi.push(e.bind(null, a));
    }
  }
  function Qe(t, e, n) {
    (t === Vt && (Ut === 2 || Ut === 9) || t.cancelPendingCommit !== null) && (yi(t, 0), Fa(
      t,
      Mt,
      on,
      !1
    )), Li(t, n), ((Rt & 2) === 0 || t !== Vt) && (t === Vt && ((Rt & 2) === 0 && (Nl |= n), le === 4 && Fa(
      t,
      Mt,
      on,
      !1
    )), ea(t));
  }
  function T1(t, e, n) {
    if ((Rt & 6) !== 0) throw Error(o(327));
    var a = !n && (e & 127) === 0 && (e & t.expiredLanes) === 0 || Hi(t, e), s = a ? Yp(t, e) : J0(t, e, !0), u = a;
    do {
      if (s === 0) {
        fi && !a && Fa(t, e, 0, !1);
        break;
      } else {
        if (n = t.current.alternate, u && !Hp(n)) {
          s = J0(t, e, !1), u = !1;
          continue;
        }
        if (s === 2) {
          if (u = e, t.errorRecoveryDisabledLanes & u)
            var d = 0;
          else
            d = t.pendingLanes & -536870913, d = d !== 0 ? d : d & 536870912 ? 536870912 : 0;
          if (d !== 0) {
            e = d;
            t: {
              var v = t;
              s = bo;
              var T = v.current.memoizedState.isDehydrated;
              if (T && (yi(v, d).flags |= 256), d = J0(
                v,
                d,
                !1
              ), d !== 2 && d !== 6) {
                if (V0 && !T) {
                  v.errorRecoveryDisabledLanes |= u, Nl |= u, s = 4;
                  break t;
                }
                u = Ze, Ze = s, u !== null && (Ze === null ? Ze = u : Ze.push.apply(
                  Ze,
                  u
                ));
              }
              s = d;
            }
            if (u = !1, s !== 2) continue;
          }
        }
        if (s === 1) {
          yi(t, 0), Fa(t, e, 0, !0);
          break;
        }
        t: {
          switch (a = t, u = s, u) {
            case 0:
            case 1:
              throw Error(o(345));
            case 4:
              if ((e & 4194048) !== e && (e & 62914560) !== e)
                break;
            case 6:
              Fa(
                a,
                e,
                on,
                !Qa
              );
              break t;
            case 2:
              Ze = null;
              break;
            case 3:
            case 5:
              break;
            default:
              throw Error(o(329));
          }
          if ((e & 62914560) === e && (s = rr + 300 - We(), 10 < s)) {
            if (Fa(
              a,
              e,
              on,
              !Qa
            ), ss(a, 0, !0) !== 0) break t;
            ta = e, a.timeoutHandle = dc(
              E1.bind(
                null,
                a,
                n,
                Ze,
                cr,
                X0,
                e,
                on,
                Nl,
                hi,
                Qa,
                u,
                "Throttled",
                -0,
                0
              ),
              s
            );
            break t;
          }
          E1(
            a,
            n,
            Ze,
            cr,
            X0,
            e,
            on,
            Nl,
            hi,
            Qa,
            u,
            null,
            -0,
            0
          );
        }
      }
      break;
    } while (!0);
    ea(t);
  }
  function E1(t, e, n, a, s, u, d, v, T, D, q, L, R, G) {
    t.timeoutHandle = -1;
    var W = e.subtreeFlags, lt = (u & 335544064) === u;
    if (L = null, (lt || W & 8192 || (W & 16785408) === 16785408) && (L = {
      stylesheets: null,
      count: 0,
      imgCount: 0,
      imgBytes: 0,
      suspenseyImages: [],
      waitingForImages: !0,
      waitingForViewTransition: !1,
      unsuspend: Zn
    }, an = null, y1(
      e,
      u,
      L
    ), lt && (W = L, lt = t.containerInfo, lt = (lt.nodeType === 9 ? lt : lt.ownerDocument).__reactViewTransition, lt != null && (W.count++, W.waitingForViewTransition = !0, W = zo.bind(W), lt.finished.then(W, W))), W = (u & 62914560) === u ? rr - We() : (u & 4194048) === u ? w1 - We() : 0, W = X5(
      L,
      W
    ), W !== null)) {
      ta = u, t.cancelPendingCommit = W(
        D1.bind(
          null,
          t,
          e,
          u,
          n,
          a,
          s,
          d,
          v,
          T,
          D,
          q,
          L,
          null,
          R,
          G
        )
      ), Fa(t, u, d, !D);
      return;
    }
    D1(
      t,
      e,
      u,
      n,
      a,
      s,
      d,
      v,
      T,
      D,
      q,
      L
    );
  }
  function Hp(t) {
    for (var e = t; ; ) {
      var n = e.tag;
      if ((n === 0 || n === 11 || n === 15) && e.flags & 16384 && (n = e.updateQueue, n !== null && (n = n.stores, n !== null)))
        for (var a = 0; a < n.length; a++) {
          var s = n[a], u = s.getSnapshot;
          s = s.value;
          try {
            if (!en(u(), s)) return !1;
          } catch {
            return !1;
          }
        }
      if (n = e.child, e.subtreeFlags & 16384 && n !== null)
        n.return = e, e = n;
      else {
        if (e === t) break;
        for (; e.sibling === null; ) {
          if (e.return === null || e.return === t) return !0;
          e = e.return;
        }
        e.sibling.return = e.return, e = e.sibling;
      }
    }
    return !0;
  }
  function Fa(t, e, n, a) {
    e = bf(t, e), e &= ~sr, e &= ~Nl, t.suspendedLanes |= e, t.pingedLanes &= ~e, a && (t.warmLanes |= e), a = t.expirationTimes;
    for (var s = e; 0 < s; ) {
      var u = 31 - Pe(s), d = 1 << u;
      a[u] = -1, s &= ~d;
    }
    n !== 0 && Mf(t, n, e);
  }
  function hr() {
    return (Rt & 6) === 0 ? (Mo(0), !1) : !0;
  }
  function K0() {
    if (xt !== null) {
      if (Ut === 0)
        var t = xt.return;
      else
        t = xt, ma = pl = null, e0(t), ai = null, lo = 0, t = xt;
      for (; t !== null; )
        Jd(t.alternate, t), t = t.return;
      xt = null;
    }
  }
  function yi(t, e) {
    var n = t.timeoutHandle;
    return n !== -1 && (t.timeoutHandle = -1, c5(n)), n = t.cancelPendingCommit, n !== null && (t.cancelPendingCommit = null, n()), ta = 0, K0(), Vt = t, xt = n = ha(t.current, null), Mt = e, Ut = 0, ln = null, Qa = !1, fi = Hi(t, e), V0 = !1, hi = on = sr = Nl = Ka = le = 0, Ze = bo = null, X0 = !1, ba = bf(t, e), bs(), n;
  }
  function A1(t, e) {
    pt = null, ot.H = Zs, e === ni || e === Rs ? (e = Dh(), Ut = 3) : e === Yu ? (e = Dh(), Ut = 4) : Ut = e === p0 ? 8 : e !== null && typeof e == "object" && typeof e.then == "function" ? 6 : 1, ln = e, xt === null && (le = 1, Qs(
      t,
      gn(e, t.current)
    ));
  }
  function O1() {
    var t = Ee.current;
    return t === null ? !0 : (Mt & 4194048) === Mt ? _e === null : (Mt & 62914560) === Mt || (Mt & 536870912) !== 0 ? t === _e : !1;
  }
  function N1() {
    var t = ot.H;
    return ot.H = Zs, t === null ? Zs : t;
  }
  function z1() {
    var t = ot.A;
    return ot.A = Gp, t;
  }
  function dr() {
    le = 4, Qa || (Mt & 4194048) !== Mt && Ee.current !== null || (fi = !0), (Ka & 134217727) === 0 && (Nl & 134217727) === 0 || Vt === null || Fa(
      Vt,
      Mt,
      on,
      !1
    );
  }
  function J0(t, e, n) {
    var a = Rt;
    Rt |= 2;
    var s = N1(), u = z1();
    (Vt !== t || Mt !== e) && (cr = null, yi(t, e)), e = !1;
    var d = le;
    t: do
      try {
        if (Ut !== 0 && xt !== null) {
          var v = xt, T = ln;
          switch (Ut) {
            case 8:
              K0(), d = 6;
              break t;
            case 3:
            case 2:
            case 9:
            case 6:
              Ee.current === null && (e = !0);
              var D = Ut;
              if (Ut = 0, ln = null, vi(t, v, T, D), n && fi) {
                d = 0;
                break t;
              }
              break;
            default:
              D = Ut, Ut = 0, ln = null, vi(t, v, T, D);
          }
        }
        Lp(), d = le;
        break;
      } catch (q) {
        A1(t, q);
      }
    while (!0);
    return e && t.shellSuspendCounter++, ma = pl = null, Rt = a, ot.H = s, ot.A = u, xt === null && (Vt = null, Mt = 0, bs()), d;
  }
  function Lp() {
    for (; xt !== null; ) C1(xt);
  }
  function Yp(t, e) {
    var n = Rt;
    Rt |= 2;
    var a = N1(), s = z1();
    Vt !== t || Mt !== e ? (cr = null, ur = We() + 500, yi(t, e)) : fi = Hi(
      t,
      e
    );
    t: do
      try {
        if (Ut !== 0 && xt !== null) {
          e = xt;
          var u = ln;
          e: switch (Ut) {
            case 1:
              Ut = 0, ln = null, vi(t, e, u, 1);
              break;
            case 2:
            case 9:
              if (Rh(u)) {
                Ut = 0, ln = null, R1(e);
                break;
              }
              e = function() {
                Ut !== 2 && Ut !== 9 || Vt !== t || (Ut = 7), ea(t);
              }, u.then(e, e);
              break t;
            case 3:
              Ut = 7;
              break t;
            case 4:
              Ut = 5;
              break t;
            case 7:
              Rh(u) ? (Ut = 0, ln = null, R1(e)) : (Ut = 0, ln = null, vi(t, e, u, 7));
              break;
            case 5:
              var d = null;
              switch (xt.tag) {
                case 26:
                  d = xt.memoizedState;
                case 5:
                case 27:
                  var v = xt;
                  if (d ? M2(d) : v.stateNode.complete) {
                    Ut = 0, ln = null;
                    var T = v.sibling;
                    if (T !== null) xt = T;
                    else {
                      var D = v.return;
                      D !== null ? (xt = D, mr(D)) : xt = null;
                    }
                    break e;
                  }
              }
              Ut = 0, ln = null, vi(t, e, u, 5);
              break;
            case 6:
              Ut = 0, ln = null, vi(t, e, u, 6);
              break;
            case 8:
              K0(), le = 6;
              break t;
            default:
              throw Error(o(462));
          }
        }
        Vp();
        break;
      } catch (q) {
        A1(t, q);
      }
    while (!0);
    return ma = pl = null, ot.H = a, ot.A = s, Rt = n, xt !== null ? 0 : (Vt = null, Mt = 0, bs(), le);
  }
  function Vp() {
    for (; xt !== null && !og(); )
      C1(xt);
  }
  function C1(t) {
    var e = Qd(t.alternate, t, ba);
    t.memoizedProps = t.pendingProps, e === null ? mr(t) : xt = e;
  }
  function R1(t) {
    var e = t, n = e.alternate;
    switch (e.tag) {
      case 15:
      case 0:
        e = qd(
          n,
          e,
          e.pendingProps,
          e.type,
          void 0,
          Mt
        );
        break;
      case 11:
        e = qd(
          n,
          e,
          e.pendingProps,
          e.type.render,
          e.ref,
          Mt
        );
        break;
      case 5:
        e0(e);
        var a = e;
        a === xe && (vt ? (As(a), a.tag === 5 && a.stateNode != null && (Qt = a.stateNode)) : (As(a), vt = !0));
      default:
        Jd(n, e), e = xt = bh(e, ba), e = Qd(n, e, ba);
    }
    t.memoizedProps = t.pendingProps, e === null ? mr(t) : xt = e;
  }
  function vi(t, e, n, a) {
    ma = pl = null, e0(e), ai = null, lo = 0;
    var s = e.return;
    try {
      if (Cp(
        t,
        s,
        e,
        n,
        Mt
      )) {
        le = 1, Qs(
          t,
          gn(n, t.current)
        ), xt = null;
        return;
      }
    } catch (u) {
      if (s !== null) throw xt = s, u;
      le = 1, Qs(
        t,
        gn(n, t.current)
      ), xt = null;
      return;
    }
    e.flags & 32768 ? (vt || a === 1 ? t = !0 : fi || (Mt & 536870912) !== 0 ? t = !1 : (Qa = t = !0, (a === 2 || a === 9 || a === 3 || a === 6) && (a = Ee.current, a !== null && a.tag === 13 && (a.flags |= 16384))), _1(e, t)) : mr(e);
  }
  function mr(t) {
    var e = t;
    do {
      if ((e.flags & 32768) !== 0) {
        _1(
          e,
          Qa
        );
        return;
      }
      t = e.return;
      var n = kp(
        e.alternate,
        e,
        ba
      );
      if (n !== null) {
        xt = n;
        return;
      }
      if (e = e.sibling, e !== null) {
        xt = e;
        return;
      }
      xt = e = t;
    } while (e !== null);
    le === 0 && (le = 5);
  }
  function _1(t, e) {
    do {
      var n = Bp(t.alternate, t);
      if (n !== null) {
        n.flags &= 32767, xt = n;
        return;
      }
      if (n = t.return, n !== null && (n.flags |= 32768, n.subtreeFlags = 0, n.deletions = null), !e && (t = t.sibling, t !== null)) {
        xt = t;
        return;
      }
      xt = t = n;
    } while (t !== null);
    le = 6, xt = null;
  }
  function D1(t, e, n, a, s, u, d, v, T, D, q, L) {
    t.cancelPendingCommit = null;
    do
      gr();
    while (te !== 0);
    if ((Rt & 6) !== 0) throw Error(o(327));
    if (e !== null) {
      if (e === t.current) throw Error(o(177));
      t === Vt && (xt = Vt = null, Mt = 0), zl = e, _n = t, ta = n, Q0 = s, M1 = a, Xp(
        t,
        e,
        n,
        d,
        v,
        T,
        L
      );
    }
  }
  function Xp(t, e, n, a, s, u, d) {
    var v = e.lanes | e.childLanes;
    if (Z0 = v, v |= zu, pg(
      t,
      n,
      v,
      a,
      s,
      u
    ), mi = null, (n & 335544064) === n ? (gi = vp(t), a = 10262) : (gi = null, a = 10256), (e.subtreeFlags & a) !== 0 || (e.flags & a) !== 0 ? (t.callbackNode = null, t.callbackPriority = 0, Ip(as, function() {
      return $0(), null;
    })) : (t.callbackNode = null, t.callbackPriority = 0), tr = !1, a = (e.flags & 13878) !== 0, (e.subtreeFlags & 13878) !== 0 || a) {
      a = ot.T, ot.T = null, s = dt.p, dt.p = 2, u = Rt, Rt |= 4;
      try {
        jp(t, e, n);
      } finally {
        Rt = u, dt.p = s, ot.T = a;
      }
    }
    te = 1, tr ? di = p5(
      d,
      t.containerInfo,
      gi,
      F0,
      I0,
      Qp,
      W0,
      $0,
      Zp
    ) : (F0(), I0(), W0());
  }
  function Zp(t) {
    if (te !== 0) {
      var e = _n.onRecoverableError;
      e(t, { componentStack: null });
    }
  }
  function Qp() {
    te === 3 && (te = 0, g1(zl, _n), te = 4);
  }
  function F0() {
    if (te === 1) {
      te = 0;
      var t = _n, e = zl, n = ta, a = (e.flags & 13878) !== 0;
      if ((e.subtreeFlags & 13878) !== 0 || a) {
        a = ot.T, ot.T = null;
        var s = dt.p;
        dt.p = 2;
        var u = Rt;
        Rt |= 4;
        try {
          yo = ar = !1, d1(e, t, n), n = cc;
          var d = ch(t.containerInfo), v = n.focusedElem, T = n.selectionRange;
          if (d !== v && v && v.ownerDocument && uh(
            v.ownerDocument.documentElement,
            v
          )) {
            if (T !== null && Tu(v)) {
              var D = T.start, q = T.end;
              if (q === void 0 && (q = D), "selectionStart" in v)
                v.selectionStart = D, v.selectionEnd = Math.min(
                  q,
                  v.value.length
                );
              else {
                var L = v.ownerDocument || document, R = L && L.defaultView || window;
                if (R.getSelection) {
                  var G = R.getSelection(), W = v.textContent.length, lt = Math.min(T.start, W), yt = T.end === void 0 ? lt : Math.min(T.end, W);
                  !G.extend && lt > yt && (d = yt, yt = lt, lt = d);
                  var _ = rh(
                    v,
                    lt
                  ), N = rh(
                    v,
                    yt
                  );
                  if (_ && N && (G.rangeCount !== 1 || G.anchorNode !== _.node || G.anchorOffset !== _.offset || G.focusNode !== N.node || G.focusOffset !== N.offset)) {
                    var j = L.createRange();
                    j.setStart(_.node, _.offset), G.removeAllRanges(), lt > yt ? (G.addRange(j), G.extend(N.node, N.offset)) : (j.setEnd(N.node, N.offset), G.addRange(j));
                  }
                }
              }
            }
            for (L = [], G = v; G = G.parentNode; )
              G.nodeType === 1 && L.push({
                element: G,
                left: G.scrollLeft,
                top: G.scrollTop
              });
            for (typeof v.focus == "function" && v.focus(), v = 0; v < L.length; v++) {
              var H = L[v];
              H.element.scrollLeft = H.left, H.element.scrollTop = H.top;
            }
          }
          Ai = !!uc, cc = uc = null;
        } finally {
          Rt = u, dt.p = s, ot.T = a;
        }
      }
      t.current = e, te = 2;
    }
  }
  function I0() {
    if (te === 2) {
      te = 0;
      var t = _n, e = zl, n = (e.flags & 8772) !== 0;
      if ((e.subtreeFlags & 8772) !== 0 || n) {
        n = ot.T, ot.T = null;
        var a = dt.p;
        dt.p = 2;
        var s = Rt;
        Rt |= 4;
        try {
          s1(t, e.alternate, e);
        } finally {
          Rt = s, dt.p = a, ot.T = n;
        }
      }
      te = 3;
    }
  }
  function W0() {
    if (te === 4 || te === 3) {
      te = 0;
      var t = di;
      di = null, sg();
      var e = _n, n = zl, a = ta, s = M1, u = (a & 335544064) === a ? 10262 : 10256;
      if ((n.subtreeFlags & u) !== 0 || (n.flags & u) !== 0 ? te = 5 : (te = 0, zl = _n = null, k1(e, e.pendingLanes)), u = e.pendingLanes, u === 0 && (Ja = null), ou(a), n = n.stateNode, $e && typeof $e.onCommitFiberRoot == "function")
        try {
          $e.onCommitFiberRoot(
            qi,
            n,
            void 0,
            (n.current.flags & 128) === 128
          );
        } catch {
        }
      if (s !== null) {
        n = ot.T, u = dt.p, dt.p = 2, ot.T = null;
        try {
          for (var d = e.onRecoverableError, v = 0; v < s.length; v++) {
            var T = s[v];
            d(T.value, {
              componentStack: T.stack
            });
          }
        } finally {
          ot.T = n, dt.p = u;
        }
      }
      if (s = mi, d = gi, gi = null, s !== null && (mi = null, d === null && (d = []), t !== null))
        for (T = 0; T < s.length; T++)
          n = (0, s[T])(
            d
          ), n !== void 0 && t.finished.finally(n);
      (ta & 3) !== 0 && gr(), ea(e), u = e.pendingLanes, (a & 261930) !== 0 && (u & 42) !== 0 ? e === fr ? wo++ : (wo = 0, fr = e) : (wo = 0, fr = null), Mo(0);
    }
  }
  function k1(t, e) {
    (t.pooledCacheLanes &= e) === 0 && (e = t.pooledCache, e != null && (t.pooledCache = null, eo(e)));
  }
  function gr() {
    return di !== null && (di.skipTransition(), di = null), F0(), I0(), W0(), $0();
  }
  function $0() {
    if (te !== 5) return !1;
    var t = _n, e = Z0;
    Z0 = 0;
    var n = ou(ta), a = ot.T, s = dt.p;
    try {
      dt.p = 32 > n ? 32 : n, ot.T = null, n = Q0, Q0 = null;
      var u = _n, d = ta;
      if (te = 0, zl = _n = null, ta = 0, (Rt & 6) !== 0) throw Error(o(331));
      var v = Rt;
      if (Rt |= 4, x1(u.current), p1(
        u,
        u.current,
        d,
        n
      ), Rt = v, Mo(0, !1), $e && typeof $e.onPostCommitFiberRoot == "function")
        try {
          $e.onPostCommitFiberRoot(qi, u);
        } catch {
        }
      return !0;
    } finally {
      dt.p = s, ot.T = a, k1(t, e);
    }
  }
  function B1(t, e, n) {
    e = gn(n, e), e = g0(t.stateNode, e, 2), t = Ha(t, e, 2), t !== null && (Li(t, 2), ea(t));
  }
  function Gt(t, e, n) {
    if (t.tag === 3)
      B1(t, t, n);
    else
      for (; e !== null; ) {
        if (e.tag === 3) {
          B1(
            e,
            t,
            n
          );
          break;
        } else if (e.tag === 1) {
          var a = e.stateNode;
          if (typeof e.type.getDerivedStateFromError == "function" || typeof a.componentDidCatch == "function" && (Ja === null || !Ja.has(a))) {
            t = gn(n, t), n = Rd(2), a = Ha(e, n, 2), a !== null && (_d(
              n,
              a,
              e,
              t
            ), Li(a, 2), ea(a));
            break;
          }
        }
        e = e.return;
      }
  }
  function P0(t, e, n) {
    var a = t.pingCache;
    if (a === null) {
      a = t.pingCache = new qp();
      var s = /* @__PURE__ */ new Set();
      a.set(e, s);
    } else
      s = a.get(e), s === void 0 && (s = /* @__PURE__ */ new Set(), a.set(e, s));
    s.has(n) || (V0 = !0, s.add(n), t = Kp.bind(null, t, e, n), e.then(t, t));
  }
  function Kp(t, e, n) {
    var a = t.pingCache;
    a !== null && a.delete(e), t.pingedLanes |= t.suspendedLanes & n, t.warmLanes &= ~n, Vt === t && (Mt & n) === n && ((le === 4 || le === 3 && (Mt & 62914560) === Mt && 300 > We() - rr) && (Rt & 2) === 0 ? yi(t, 0) : sr |= n, hi === Mt && (hi = 0)), ea(t);
  }
  function j1(t, e) {
    e === 0 && (e = wf()), t = dl(t, e), t !== null && (Li(t, e), ea(t));
  }
  function Jp(t) {
    var e = t.memoizedState, n = 0;
    e !== null && (n = e.retryLane), j1(t, n);
  }
  function Fp(t, e) {
    var n = 0;
    switch (t.tag) {
      case 31:
      case 13:
        var a = t.stateNode, s = t.memoizedState;
        s !== null && (n = s.retryLane);
        break;
      case 19:
        a = t.stateNode;
        break;
      case 22:
        a = t.stateNode._retryCache;
        break;
      default:
        throw Error(o(314));
    }
    a !== null && a.delete(e), j1(t, n);
  }
  function Ip(t, e) {
    return nu(t, e);
  }
  var xi = null, bi = null, tc = !1, pr = !1, ec = !1, Ia = 0;
  function ea(t) {
    t !== bi && t.next === null && (bi === null ? xi = bi = t : bi = bi.next = t), pr = !0, tc || (tc = !0, $p());
  }
  function Mo(t, e) {
    if (!ec && pr) {
      ec = !0;
      do
        for (var n = !1, a = xi; a !== null; ) {
          if (t !== 0) {
            var s = a.pendingLanes;
            if (s === 0) var u = 0;
            else {
              var d = a.suspendedLanes, v = a.pingedLanes;
              u = (1 << 31 - Pe(42 | t) + 1) - 1, u &= s & ~(d & ~v), u = u & 201326741 ? u & 201326741 | 1 : u ? u | 2 : 0;
            }
            u !== 0 && (n = !0, H1(a, u));
          } else
            u = Mt, u = ss(
              a,
              a === Vt ? u : 0,
              a.cancelPendingCommit !== null || a.timeoutHandle !== -1
            ), (u & 3) === 0 || Hi(a, u) || (n = !0, H1(a, u));
          a = a.next;
        }
      while (n);
      ec = !1;
    }
  }
  function Wp() {
    U1();
  }
  function U1() {
    pr = tc = !1;
    var t = 0;
    Ia !== 0 && u5() && (t = Ia);
    for (var e = We(), n = null, a = xi; a !== null; ) {
      var s = a.next, u = G1(a, e);
      u === 0 ? (a.next = null, n === null ? xi = s : n.next = s, s === null && (bi = n)) : (n = a, (t !== 0 || (u & 3) !== 0) && (pr = !0)), a = s;
    }
    te !== 0 && te !== 5 || Mo(t), Ia !== 0 && (Ia = 0);
  }
  function G1(t, e) {
    for (var n = t.suspendedLanes, a = t.pingedLanes, s = t.expirationTimes, u = t.pendingLanes & -62914561; 0 < u; ) {
      var d = 31 - Pe(u), v = 1 << d, T = s[d];
      T === -1 ? ((v & n) === 0 || (v & a) !== 0) && (s[d] = gg(v, e)) : T <= e && (t.expiredLanes |= v), u &= ~v;
    }
    if (e = Vt, n = Mt, n = ss(
      t,
      t === e ? n : 0,
      t.cancelPendingCommit !== null || t.timeoutHandle !== -1
    ), a = t.callbackNode, n === 0 || t === e && (Ut === 2 || Ut === 9) || t.cancelPendingCommit !== null)
      return a !== null && a !== null && au(a), t.callbackNode = null, t.callbackPriority = 0;
    if ((n & 3) === 0 || Hi(t, n)) {
      if (e = n & -n, e === t.callbackPriority) return e;
      switch (a !== null && au(a), ou(n)) {
        case 2:
        case 8:
          n = vf;
          break;
        case 32:
          n = as;
          break;
        case 268435456:
          n = xf;
          break;
        default:
          n = as;
      }
      return a = q1.bind(null, t), n = nu(n, a), t.callbackPriority = e, t.callbackNode = n, e;
    }
    return a !== null && a !== null && au(a), t.callbackPriority = 2, t.callbackNode = null, 2;
  }
  function q1(t, e) {
    if (te !== 0 && te !== 5)
      return t.callbackNode = null, t.callbackPriority = 0, null;
    var n = t.callbackNode;
    if (gr() && t.callbackNode !== n)
      return null;
    var a = Mt;
    return a = ss(
      t,
      t === Vt ? a : 0,
      t.cancelPendingCommit !== null || t.timeoutHandle !== -1
    ), a === 0 ? null : (T1(t, a, e), G1(t, We()), t.callbackNode != null && t.callbackNode === n ? q1.bind(null, t) : null);
  }
  function H1(t, e) {
    if (gr()) return null;
    T1(t, e, !0);
  }
  function $p() {
    f5(function() {
      (Rt & 6) !== 0 ? nu(
        yf,
        Wp
      ) : U1();
    });
  }
  function nc() {
    if (Ia === 0) {
      var t = xl;
      t === 0 && (t = ls, ls <<= 1, (ls & 261888) === 0 && (ls = 256)), Ia = t;
    }
    return Ia;
  }
  function L1(t) {
    return t == null || typeof t == "symbol" || typeof t == "boolean" ? null : typeof t == "function" ? t : hs(t);
  }
  function Pp(t, e, n, a, s) {
    if (e === "submit" && n && n.stateNode === s) {
      var u = L1(
        (s[Le] || null).action
      ), d = a.submitter;
      d && (e = (e = d[Le] || null) ? L1(e.formAction) : d.getAttribute("formAction"), e !== null && (u = e, d = null));
      var v = new ps(
        "action",
        "action",
        null,
        a,
        s
      );
      t.push({
        event: v,
        listeners: [
          {
            instance: null,
            listener: function() {
              if (a.defaultPrevented) {
                if (Ia !== 0) {
                  var T = new FormData(s, d);
                  c0(
                    n,
                    {
                      pending: !0,
                      data: T,
                      method: s.method,
                      action: u
                    },
                    null,
                    T
                  );
                }
              } else
                typeof u == "function" && (v.preventDefault(), T = new FormData(s, d), c0(
                  n,
                  {
                    pending: !0,
                    data: T,
                    method: s.method,
                    action: u
                  },
                  u,
                  T
                ));
            },
            currentTarget: s
          }
        ]
      });
    }
  }
  for (var ac = 0; ac < Nu.length; ac++) {
    var lc = Nu[ac], t5 = lc.toLowerCase(), e5 = lc[0].toUpperCase() + lc.slice(1);
    Nn(
      t5,
      "on" + e5
    );
  }
  Nn(dh, "onAnimationEnd"), Nn(mh, "onAnimationIteration"), Nn(gh, "onAnimationStart"), Nn("dblclick", "onDoubleClick"), Nn("focusin", "onFocus"), Nn("focusout", "onBlur"), Nn(cp, "onTransitionRun"), Nn(fp, "onTransitionStart"), Nn(hp, "onTransitionCancel"), Nn(ph, "onTransitionEnd"), Yl("onMouseEnter", ["mouseout", "mouseover"]), Yl("onMouseLeave", ["mouseout", "mouseover"]), Yl("onPointerEnter", ["pointerout", "pointerover"]), Yl("onPointerLeave", ["pointerout", "pointerover"]), cl(
    "onChange",
    "change click focusin focusout input keydown keyup selectionchange".split(" ")
  ), cl(
    "onSelect",
    "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(
      " "
    )
  ), cl("onBeforeInput", [
    "compositionend",
    "keypress",
    "textInput",
    "paste"
  ]), cl(
    "onCompositionEnd",
    "compositionend focusout keydown keypress keyup mousedown".split(" ")
  ), cl(
    "onCompositionStart",
    "compositionstart focusout keydown keypress keyup mousedown".split(" ")
  ), cl(
    "onCompositionUpdate",
    "compositionupdate focusout keydown keypress keyup mousedown".split(" ")
  );
  var So = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(
    " "
  ), n5 = new Set(
    "beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(So)
  );
  function Y1(t, e) {
    e = (e & 4) !== 0;
    for (var n = 0; n < t.length; n++) {
      var a = t[n], s = a.event;
      a = a.listeners;
      t: {
        var u = void 0;
        if (e)
          for (var d = a.length - 1; 0 <= d; d--) {
            var v = a[d], T = v.instance, D = v.currentTarget;
            if (v = v.listener, T !== u && s.isPropagationStopped())
              break t;
            u = v, s.currentTarget = D;
            try {
              u(s);
            } catch (q) {
              xs(q);
            }
            s.currentTarget = null, u = T;
          }
        else
          for (d = 0; d < a.length; d++) {
            if (v = a[d], T = v.instance, D = v.currentTarget, v = v.listener, T !== u && s.isPropagationStopped())
              break t;
            u = v, s.currentTarget = D;
            try {
              u(s);
            } catch (q) {
              xs(q);
            }
            s.currentTarget = null, u = T;
          }
      }
    }
  }
  function bt(t, e) {
    var n = e[Of];
    n === void 0 && (n = e[Of] = /* @__PURE__ */ new Set());
    var a = t + "__bubble";
    n.has(a) || (V1(e, t, 2, !1), n.add(a));
  }
  function ic(t, e, n) {
    var a = 0;
    e && (a |= 4), V1(
      n,
      t,
      a,
      e
    );
  }
  var yr = "_reactListening" + Math.random().toString(36).slice(2);
  function oc(t) {
    if (!t[yr]) {
      t[yr] = !0, Cf.forEach(function(n) {
        n !== "selectionchange" && (n5.has(n) || ic(n, !1, t), ic(n, !0, t));
      });
      var e = t.nodeType === 9 ? t : t.ownerDocument;
      e === null || e[yr] || (e[yr] = !0, ic("selectionchange", !1, e));
    }
  }
  function V1(t, e, n, a) {
    switch (_2(e)) {
      case 2:
        var s = J5;
        break;
      case 8:
        s = F5;
        break;
      default:
        s = Ac;
    }
    n = s.bind(
      null,
      e,
      n,
      t
    ), s = void 0, !mu || e !== "touchstart" && e !== "touchmove" && e !== "wheel" || (s = !0), a ? s !== void 0 ? t.addEventListener(e, n, {
      capture: !0,
      passive: s
    }) : t.addEventListener(e, n, !0) : s !== void 0 ? t.addEventListener(e, n, {
      passive: s
    }) : t.addEventListener(e, n, !1);
  }
  function sc(t, e, n, a, s) {
    var u = a;
    if ((e & 1) === 0 && (e & 2) === 0 && a !== null)
      t: for (; ; ) {
        if (a === null) return;
        var d = a.tag;
        if (d === 3 || d === 4) {
          var v = a.stateNode.containerInfo;
          if (v === s) break;
          if (d === 4)
            for (d = a.return; d !== null; ) {
              var T = d.tag;
              if ((T === 3 || T === 4) && d.stateNode.containerInfo === s)
                return;
              d = d.return;
            }
          for (; v !== null; ) {
            if (d = ul(v), d === null) return;
            if (T = d.tag, T === 5 || T === 6 || T === 26 || T === 27) {
              a = u = d;
              continue t;
            }
            v = v.parentNode;
          }
        }
        a = a.return;
      }
    Vf(function() {
      var D = u, q = hu(n), L = [];
      t: {
        var R = yh.get(t);
        if (R !== void 0) {
          var G = ps, W = t;
          switch (t) {
            case "keypress":
              if (ms(n) === 0) break t;
            case "keydown":
            case "keyup":
              G = Hg;
              break;
            case "focusin":
              W = "focus", G = vu;
              break;
            case "focusout":
              W = "blur", G = vu;
              break;
            case "beforeblur":
            case "afterblur":
              G = vu;
              break;
            case "click":
              if (n.button === 2) break t;
            case "auxclick":
            case "dblclick":
            case "mousedown":
            case "mousemove":
            case "mouseup":
            case "mouseout":
            case "mouseover":
            case "contextmenu":
              G = Qf;
              break;
            case "drag":
            case "dragend":
            case "dragenter":
            case "dragexit":
            case "dragleave":
            case "dragover":
            case "dragstart":
            case "drop":
              G = Ng;
              break;
            case "touchcancel":
            case "touchend":
            case "touchmove":
            case "touchstart":
              G = Zg;
              break;
            case dh:
            case mh:
            case gh:
              G = Rg;
              break;
            case ph:
              G = Kg;
              break;
            case "scroll":
            case "scrollend":
              G = Ag;
              break;
            case "wheel":
              G = Fg;
              break;
            case "copy":
            case "cut":
            case "paste":
              G = Dg;
              break;
            case "gotpointercapture":
            case "lostpointercapture":
            case "pointercancel":
            case "pointerdown":
            case "pointermove":
            case "pointerout":
            case "pointerover":
            case "pointerup":
              G = Jf;
              break;
            case "submit":
              G = Vg;
              break;
            case "toggle":
            case "beforetoggle":
              G = Wg;
          }
          var lt = (e & 4) !== 0, yt = !lt && (t === "scroll" || t === "scrollend"), _ = lt ? R !== null ? R + "Capture" : null : R;
          lt = [];
          for (var N = D, j; N !== null; ) {
            var H = N;
            if (j = H.stateNode, H = H.tag, H !== 5 && H !== 26 && H !== 27 || j === null || _ === null || (H = Xi(N, _), H != null && lt.push(
              To(N, H, j)
            )), yt) break;
            N = N.return;
          }
          0 < lt.length && (R = new G(
            R,
            W,
            null,
            n,
            q
          ), L.push({ event: R, listeners: lt }));
        }
      }
      if ((e & 7) === 0) {
        t: {
          if (G = t === "mouseover" || t === "pointerover", R = t === "mouseout" || t === "pointerout", G && n !== fu && (W = n.relatedTarget || n.fromElement) && (ul(W) || W[ql]))
            break t;
          (R || G) && (W = q.window === q ? q : (G = q.ownerDocument) ? G.defaultView || G.parentWindow : window, R ? (G = n.relatedTarget || n.toElement, R = D, G = G ? ul(G) : null, G !== null && (yt = f(G), lt = G.tag, G !== yt || lt !== 5 && lt !== 27 && lt !== 6) && (G = null)) : (R = null, G = D), R !== G && (lt = Qf, H = "onMouseLeave", _ = "onMouseEnter", N = "mouse", (t === "pointerout" || t === "pointerover") && (lt = Jf, H = "onPointerLeave", _ = "onPointerEnter", N = "pointer"), yt = R == null ? W : Vi(R), j = G == null ? W : Vi(G), W = new lt(
            H,
            N + "leave",
            R,
            n,
            q
          ), W.target = yt, W.relatedTarget = j, H = null, ul(q) === D && (lt = new lt(
            _,
            N + "enter",
            G,
            n,
            q
          ), lt.target = j, lt.relatedTarget = yt, H = lt), yt = H, lt = R && G ? $(
            R,
            G,
            a5
          ) : null, R !== null && X1(
            L,
            W,
            R,
            lt,
            !1
          ), G !== null && yt !== null && X1(
            L,
            yt,
            G,
            lt,
            !0
          )));
        }
        t: {
          if (R = D ? Vi(D) : window, G = R.nodeName && R.nodeName.toLowerCase(), G === "select" || G === "input" && R.type === "file")
            var et = nh;
          else if (th(R))
            if (ah)
              et = sp;
            else {
              et = ip;
              var St = lp;
            }
          else
            G = R.nodeName, !G || G.toLowerCase() !== "input" || R.type !== "checkbox" && R.type !== "radio" ? D && cu(D.elementType) && (et = nh) : et = op;
          if (et && (et = et(t, D))) {
            eh(
              L,
              et,
              n,
              q
            );
            break t;
          }
          St && St(t, R, D);
        }
        switch (St = D ? Vi(D) : window, t) {
          case "focusin":
            (th(St) || St.contentEditable === "true") && (Jl = St, Eu = D, $i = null);
            break;
          case "focusout":
            $i = Eu = Jl = null;
            break;
          case "mousedown":
            Au = !0;
            break;
          case "contextmenu":
          case "mouseup":
          case "dragend":
            Au = !1, fh(L, n, q);
            break;
          case "selectionchange":
            if (up) break;
          case "keydown":
          case "keyup":
            fh(L, n, q);
        }
        var st;
        if (bu)
          t: {
            switch (t) {
              case "compositionstart":
                var ht = "onCompositionStart";
                break t;
              case "compositionend":
                ht = "onCompositionEnd";
                break t;
              case "compositionupdate":
                ht = "onCompositionUpdate";
                break t;
            }
            ht = void 0;
          }
        else
          Kl ? $f(t, n) && (ht = "onCompositionEnd") : t === "keydown" && n.keyCode === 229 && (ht = "onCompositionStart");
        ht && (Ff && n.locale !== "ko" && (Kl || ht !== "onCompositionStart" ? ht === "onCompositionEnd" && Kl && (st = Xf()) : (Ra = q, gu = "value" in Ra ? Ra.value : Ra.textContent, Kl = !0)), St = vr(D, ht), 0 < St.length && (ht = new Kf(
          ht,
          t,
          null,
          n,
          q
        ), L.push({ event: ht, listeners: St }), st ? ht.data = st : (st = Pf(n), st !== null && (ht.data = st)))), (st = Pg ? tp(t, n) : ep(t, n)) && (ht = vr(D, "onBeforeInput"), 0 < ht.length && (St = new Kf(
          "onBeforeInput",
          "beforeinput",
          null,
          n,
          q
        ), L.push({
          event: St,
          listeners: ht
        }), St.data = st)), Pp(
          L,
          t,
          D,
          n,
          q
        );
      }
      Y1(L, e);
    });
  }
  function To(t, e, n) {
    return {
      instance: t,
      listener: e,
      currentTarget: n
    };
  }
  function vr(t, e) {
    for (var n = e + "Capture", a = []; t !== null; ) {
      var s = t, u = s.stateNode;
      if (s = s.tag, s !== 5 && s !== 26 && s !== 27 || u === null || (s = Xi(t, n), s != null && a.unshift(
        To(t, s, u)
      ), s = Xi(t, e), s != null && a.push(
        To(t, s, u)
      )), t.tag === 3) return a;
      t = t.return;
    }
    return [];
  }
  function a5(t) {
    if (t === null) return null;
    do
      t = t.return;
    while (t && t.tag !== 5 && t.tag !== 27);
    return t || null;
  }
  function X1(t, e, n, a, s) {
    for (var u = e._reactName, d = []; n !== null && n !== a; ) {
      var v = n, T = v.alternate, D = v.stateNode;
      if (v = v.tag, T !== null && T === a) break;
      v !== 5 && v !== 26 && v !== 27 || D === null || (T = D, s ? (D = Xi(n, u), D != null && d.unshift(
        To(n, D, T)
      )) : s || (D = Xi(n, u), D != null && d.push(
        To(n, D, T)
      ))), n = n.return;
    }
    d.length !== 0 && t.push({ event: e, listeners: d });
  }
  var l5 = /\r\n?/g, i5 = /\u0000|\uFFFD/g;
  function Z1(t) {
    return (typeof t == "string" ? t : "" + t).replace(l5, `
`).replace(i5, "");
  }
  function Q1(t, e) {
    return e = Z1(e), Z1(t) === e;
  }
  function qt(t, e, n, a, s, u) {
    switch (n) {
      case "children":
        if (typeof a == "string")
          e === "body" || e === "textarea" && a === "" || Xl(t, a);
        else if (typeof a == "number" || typeof a == "bigint")
          e !== "body" && Xl(t, "" + a);
        else return;
        break;
      case "className":
        fs(t, "class", a);
        break;
      case "tabIndex":
        fs(t, "tabindex", a);
        break;
      case "dir":
      case "role":
      case "viewBox":
      case "width":
      case "height":
        fs(t, n, a);
        break;
      case "style":
        Lf(t, a, u);
        return;
      case "data":
        if (e !== "object") {
          fs(t, "data", a);
          break;
        }
      case "src":
      case "href":
        if (a === "" && (e !== "a" || n !== "href")) {
          t.removeAttribute(n);
          break;
        }
        if (a == null || typeof a == "function" || typeof a == "symbol" || typeof a == "boolean") {
          t.removeAttribute(n);
          break;
        }
        a = hs(a), t.setAttribute(n, a);
        break;
      case "action":
      case "formAction":
        if (typeof a == "function") {
          t.setAttribute(
            n,
            "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')"
          );
          break;
        } else
          typeof u == "function" && (n === "formAction" ? (e !== "input" && qt(t, e, "name", s.name, s, null), qt(
            t,
            e,
            "formEncType",
            s.formEncType,
            s,
            null
          ), qt(
            t,
            e,
            "formMethod",
            s.formMethod,
            s,
            null
          ), qt(
            t,
            e,
            "formTarget",
            s.formTarget,
            s,
            null
          )) : (qt(t, e, "encType", s.encType, s, null), qt(t, e, "method", s.method, s, null), qt(t, e, "target", s.target, s, null)));
        if (a == null || typeof a == "symbol" || typeof a == "boolean") {
          t.removeAttribute(n);
          break;
        }
        a = hs(a), t.setAttribute(n, a);
        break;
      case "onClick":
        a != null && (t.onclick = Zn);
        return;
      case "onScroll":
        a != null && bt("scroll", t);
        return;
      case "onScrollEnd":
        a != null && bt("scrollend", t);
        return;
      case "dangerouslySetInnerHTML":
        if (a != null) {
          if (typeof a != "object" || !("__html" in a))
            throw Error(o(61));
          if (n = a.__html, n != null) {
            if (s.children != null) throw Error(o(60));
            u?.__html !== n && (t.innerHTML = n);
          }
        }
        break;
      case "multiple":
        t.multiple = a && typeof a != "function" && typeof a != "symbol";
        break;
      case "muted":
        t.muted = a && typeof a != "function" && typeof a != "symbol";
        break;
      case "suppressContentEditableWarning":
      case "suppressHydrationWarning":
      case "defaultValue":
      case "defaultChecked":
      case "innerHTML":
      case "ref":
        break;
      case "autoFocus":
        break;
      case "xlinkHref":
        if (a == null || typeof a == "function" || typeof a == "boolean" || typeof a == "symbol") {
          t.removeAttribute("xlink:href");
          break;
        }
        n = hs(a), t.setAttributeNS(
          "http://www.w3.org/1999/xlink",
          "xlink:href",
          n
        );
        break;
      case "contentEditable":
      case "spellCheck":
      case "draggable":
      case "value":
      case "autoReverse":
      case "externalResourcesRequired":
      case "focusable":
      case "preserveAlpha":
        a != null && typeof a != "function" && typeof a != "symbol" ? t.setAttribute(n, a) : t.removeAttribute(n);
        break;
      case "inert":
      case "allowFullScreen":
      case "async":
      case "autoPlay":
      case "controls":
      case "credentialless":
      case "default":
      case "defer":
      case "disabled":
      case "disablePictureInPicture":
      case "disableRemotePlayback":
      case "formNoValidate":
      case "hidden":
      case "loop":
      case "noModule":
      case "noValidate":
      case "open":
      case "playsInline":
      case "readOnly":
      case "required":
      case "reversed":
      case "scoped":
      case "seamless":
      case "itemScope":
        a && typeof a != "function" && typeof a != "symbol" ? t.setAttribute(n, "") : t.removeAttribute(n);
        break;
      case "capture":
      case "download":
        a === !0 ? t.setAttribute(n, "") : a !== !1 && a != null && typeof a != "function" && typeof a != "symbol" ? t.setAttribute(n, a) : t.removeAttribute(n);
        break;
      case "cols":
      case "rows":
      case "size":
      case "span":
        a != null && typeof a != "function" && typeof a != "symbol" && !isNaN(a) && 1 <= a ? t.setAttribute(n, a) : t.removeAttribute(n);
        break;
      case "rowSpan":
      case "start":
        a == null || typeof a == "function" || typeof a == "symbol" || isNaN(a) ? t.removeAttribute(n) : t.setAttribute(n, a);
        break;
      case "popover":
        bt("beforetoggle", t), bt("toggle", t), cs(t, "popover", a);
        break;
      case "xlinkActuate":
        ra(
          t,
          "http://www.w3.org/1999/xlink",
          "xlink:actuate",
          a
        );
        break;
      case "xlinkArcrole":
        ra(
          t,
          "http://www.w3.org/1999/xlink",
          "xlink:arcrole",
          a
        );
        break;
      case "xlinkRole":
        ra(
          t,
          "http://www.w3.org/1999/xlink",
          "xlink:role",
          a
        );
        break;
      case "xlinkShow":
        ra(
          t,
          "http://www.w3.org/1999/xlink",
          "xlink:show",
          a
        );
        break;
      case "xlinkTitle":
        ra(
          t,
          "http://www.w3.org/1999/xlink",
          "xlink:title",
          a
        );
        break;
      case "xlinkType":
        ra(
          t,
          "http://www.w3.org/1999/xlink",
          "xlink:type",
          a
        );
        break;
      case "xmlBase":
        ra(
          t,
          "http://www.w3.org/XML/1998/namespace",
          "xml:base",
          a
        );
        break;
      case "xmlLang":
        ra(
          t,
          "http://www.w3.org/XML/1998/namespace",
          "xml:lang",
          a
        );
        break;
      case "xmlSpace":
        ra(
          t,
          "http://www.w3.org/XML/1998/namespace",
          "xml:space",
          a
        );
        break;
      case "is":
        cs(t, "is", a);
        break;
      case "innerText":
      case "textContent":
        return;
      default:
        if (!(2 < n.length) || n[0] !== "o" && n[0] !== "O" || n[1] !== "n" && n[1] !== "N")
          n = Tg.get(n) || n, cs(t, n, a);
        else return;
    }
    zt = !0;
  }
  function rc(t, e, n, a, s, u) {
    switch (n) {
      case "style":
        Lf(t, a, u);
        return;
      case "dangerouslySetInnerHTML":
        if (a != null) {
          if (typeof a != "object" || !("__html" in a))
            throw Error(o(61));
          if (n = a.__html, n != null) {
            if (s.children != null) throw Error(o(60));
            u?.__html !== n && (t.innerHTML = n);
          }
        }
        break;
      case "children":
        if (typeof a == "string") Xl(t, a);
        else if (typeof a == "number" || typeof a == "bigint")
          Xl(t, "" + a);
        else return;
        break;
      case "onScroll":
        a != null && bt("scroll", t);
        return;
      case "onScrollEnd":
        a != null && bt("scrollend", t);
        return;
      case "onClick":
        a != null && (t.onclick = Zn);
        return;
      case "suppressContentEditableWarning":
      case "suppressHydrationWarning":
      case "innerHTML":
      case "ref":
        return;
      case "innerText":
      case "textContent":
        return;
      default:
        if (!Rf.hasOwnProperty(n))
          t: {
            if (n[0] === "o" && n[1] === "n" && (s = n.endsWith("Capture"), u = n.slice(2, s ? n.length - 7 : void 0), e = t[Le] || null, e = e != null ? e[n] : null, typeof e == "function" && t.removeEventListener(u, e, s), typeof a == "function")) {
              typeof e != "function" && e !== null && (n in t ? t[n] = null : t.hasAttribute(n) && t.removeAttribute(n)), t.addEventListener(u, a, s);
              break t;
            }
            zt = !0, n in t ? t[n] = a : a === !0 ? t.setAttribute(n, "") : cs(t, n, a);
          }
        return;
    }
    zt = !0;
  }
  function Ne(t, e, n) {
    switch (e) {
      case "div":
      case "span":
      case "svg":
      case "path":
      case "a":
      case "g":
      case "p":
      case "li":
        break;
      case "img":
        bt("error", t), bt("load", t);
        var a = !1, s = !1, u;
        for (u in n)
          if (n.hasOwnProperty(u)) {
            var d = n[u];
            if (d != null)
              switch (u) {
                case "src":
                  a = !0;
                  break;
                case "srcSet":
                  s = !0;
                  break;
                case "children":
                case "dangerouslySetInnerHTML":
                  throw Error(o(137, e));
                default:
                  qt(t, e, u, d, n, null);
              }
          }
        s && qt(t, e, "srcSet", n.srcSet, n, null), a && qt(t, e, "src", n.src, n, null);
        return;
      case "input":
        bt("invalid", t);
        var v = u = d = s = null, T = null, D = null;
        for (a in n)
          if (n.hasOwnProperty(a)) {
            var q = n[a];
            if (q != null)
              switch (a) {
                case "name":
                  s = q;
                  break;
                case "type":
                  d = q;
                  break;
                case "checked":
                  T = q;
                  break;
                case "defaultChecked":
                  D = q;
                  break;
                case "value":
                  u = q;
                  break;
                case "defaultValue":
                  v = q;
                  break;
                case "children":
                case "dangerouslySetInnerHTML":
                  if (q != null)
                    throw Error(o(137, e));
                  break;
                default:
                  qt(t, e, a, q, n, null);
              }
          }
        Uf(
          t,
          u,
          v,
          T,
          D,
          d,
          s,
          !1
        );
        return;
      case "select":
        bt("invalid", t), a = d = u = null;
        for (s in n)
          if (n.hasOwnProperty(s) && (v = n[s], v != null))
            switch (s) {
              case "value":
                u = v;
                break;
              case "defaultValue":
                d = v;
                break;
              case "multiple":
                a = v;
              default:
                qt(t, e, s, v, n, null);
            }
        e = u, n = d, t.multiple = !!a, e != null ? Vl(t, !!a, e, !1) : n != null && Vl(t, !!a, n, !0);
        return;
      case "textarea":
        bt("invalid", t), u = s = a = null;
        for (d in n)
          if (n.hasOwnProperty(d) && (v = n[d], v != null))
            switch (d) {
              case "value":
                a = v;
                break;
              case "defaultValue":
                s = v;
                break;
              case "children":
                u = v;
                break;
              case "dangerouslySetInnerHTML":
                if (v != null) throw Error(o(91));
                break;
              default:
                qt(t, e, d, v, n, null);
            }
        qf(t, a, s, u);
        return;
      case "option":
        for (T in n)
          if (n.hasOwnProperty(T) && (a = n[T], a != null))
            switch (T) {
              case "selected":
                t.selected = a && typeof a != "function" && typeof a != "symbol";
                break;
              default:
                qt(t, e, T, a, n, null);
            }
        return;
      case "dialog":
        bt("beforetoggle", t), bt("toggle", t), bt("cancel", t), bt("close", t);
        break;
      case "iframe":
      case "object":
        bt("load", t);
        break;
      case "video":
      case "audio":
        for (a = 0; a < So.length; a++)
          bt(So[a], t);
        break;
      case "image":
        bt("error", t), bt("load", t);
        break;
      case "details":
        bt("toggle", t);
        break;
      case "embed":
      case "source":
      case "link":
        bt("error", t), bt("load", t);
      case "area":
      case "base":
      case "br":
      case "col":
      case "hr":
      case "keygen":
      case "meta":
      case "param":
      case "track":
      case "wbr":
      case "menuitem":
        for (D in n)
          if (n.hasOwnProperty(D) && (a = n[D], a != null))
            switch (D) {
              case "children":
              case "dangerouslySetInnerHTML":
                throw Error(o(137, e));
              default:
                qt(t, e, D, a, n, null);
            }
        return;
      default:
        if (cu(e)) {
          for (q in n)
            n.hasOwnProperty(q) && (a = n[q], a !== void 0 && rc(
              t,
              e,
              q,
              a,
              n,
              void 0
            ));
          return;
        }
    }
    for (v in n)
      n.hasOwnProperty(v) && (a = n[v], a != null && qt(t, e, v, a, n, null));
  }
  var o5 = {};
  function s5(t, e, n, a) {
    switch (e) {
      case "div":
      case "span":
      case "svg":
      case "path":
      case "a":
      case "g":
      case "p":
      case "li":
        break;
      case "input":
        var s = null, u = null, d = null, v = null, T = null, D = null, q = null;
        for (G in n) {
          var L = n[G];
          if (n.hasOwnProperty(G) && L != null)
            switch (G) {
              case "checked":
                break;
              case "value":
                break;
              case "defaultValue":
                T = L;
              default:
                a.hasOwnProperty(G) || qt(t, e, G, null, a, L);
            }
        }
        for (var R in a) {
          var G = a[R];
          if (L = n[R], a.hasOwnProperty(R) && (G != null || L != null))
            switch (R) {
              case "type":
                G !== L && (zt = !0), u = G;
                break;
              case "name":
                G !== L && (zt = !0), s = G;
                break;
              case "checked":
                G !== L && (zt = !0), D = G;
                break;
              case "defaultChecked":
                G !== L && (zt = !0), q = G;
                break;
              case "value":
                G !== L && (zt = !0), d = G;
                break;
              case "defaultValue":
                G !== L && (zt = !0), v = G;
                break;
              case "children":
              case "dangerouslySetInnerHTML":
                if (G != null)
                  throw Error(o(137, e));
                break;
              default:
                G !== L && qt(
                  t,
                  e,
                  R,
                  G,
                  a,
                  L
                );
            }
        }
        ru(
          t,
          d,
          v,
          T,
          D,
          q,
          u,
          s
        );
        return;
      case "select":
        G = d = v = R = null;
        for (u in n)
          if (T = n[u], n.hasOwnProperty(u) && T != null)
            switch (u) {
              case "value":
                break;
              case "multiple":
                G = T;
              default:
                a.hasOwnProperty(u) || qt(
                  t,
                  e,
                  u,
                  null,
                  a,
                  T
                );
            }
        for (s in a)
          if (u = a[s], T = n[s], a.hasOwnProperty(s) && (u != null || T != null))
            switch (s) {
              case "value":
                u !== T && (zt = !0), R = u;
                break;
              case "defaultValue":
                u !== T && (zt = !0), v = u;
                break;
              case "multiple":
                u !== T && (zt = !0), d = u;
              default:
                u !== T && qt(
                  t,
                  e,
                  s,
                  u,
                  a,
                  T
                );
            }
        e = v, n = d, a = G, R != null ? Vl(t, !!n, R, !1) : !!a != !!n && (e != null ? Vl(t, !!n, e, !0) : Vl(t, !!n, n ? [] : "", !1));
        return;
      case "textarea":
        G = R = null;
        for (v in n)
          if (s = n[v], n.hasOwnProperty(v) && s != null && !a.hasOwnProperty(v))
            switch (v) {
              case "value":
                break;
              case "children":
                break;
              default:
                qt(t, e, v, null, a, s);
            }
        for (d in a)
          if (s = a[d], u = n[d], a.hasOwnProperty(d) && (s != null || u != null))
            switch (d) {
              case "value":
                s !== u && (zt = !0), R = s;
                break;
              case "defaultValue":
                s !== u && (zt = !0), G = s;
                break;
              case "children":
                break;
              case "dangerouslySetInnerHTML":
                if (s != null) throw Error(o(91));
                break;
              default:
                s !== u && qt(t, e, d, s, a, u);
            }
        Gf(t, R, G);
        return;
      case "option":
        for (var W in n)
          if (R = n[W], n.hasOwnProperty(W) && R != null && !a.hasOwnProperty(W))
            switch (W) {
              case "selected":
                t.selected = !1;
                break;
              default:
                qt(
                  t,
                  e,
                  W,
                  null,
                  a,
                  R
                );
            }
        for (T in a)
          if (R = a[T], G = n[T], a.hasOwnProperty(T) && R !== G && (R != null || G != null))
            switch (T) {
              case "selected":
                R !== G && (zt = !0), t.selected = R && typeof R != "function" && typeof R != "symbol";
                break;
              default:
                qt(
                  t,
                  e,
                  T,
                  R,
                  a,
                  G
                );
            }
        return;
      case "img":
      case "link":
      case "area":
      case "base":
      case "br":
      case "col":
      case "embed":
      case "hr":
      case "keygen":
      case "meta":
      case "param":
      case "source":
      case "track":
      case "wbr":
      case "menuitem":
        for (var lt in n)
          R = n[lt], n.hasOwnProperty(lt) && R != null && !a.hasOwnProperty(lt) && qt(t, e, lt, null, a, R);
        for (D in a)
          if (R = a[D], G = n[D], a.hasOwnProperty(D) && R !== G && (R != null || G != null))
            switch (D) {
              case "children":
              case "dangerouslySetInnerHTML":
                if (R != null)
                  throw Error(o(137, e));
                break;
              default:
                qt(
                  t,
                  e,
                  D,
                  R,
                  a,
                  G
                );
            }
        return;
      default:
        if (cu(e)) {
          for (var yt in n)
            R = n[yt], n.hasOwnProperty(yt) && R !== void 0 && !a.hasOwnProperty(yt) && rc(
              t,
              e,
              yt,
              void 0,
              a,
              R
            );
          for (q in a)
            R = a[q], G = n[q], !a.hasOwnProperty(q) || R === G || R === void 0 && G === void 0 || rc(
              t,
              e,
              q,
              R,
              a,
              G
            );
          return;
        }
    }
    for (var _ in n)
      R = n[_], n.hasOwnProperty(_) && R != null && !a.hasOwnProperty(_) && qt(t, e, _, null, a, R);
    for (L in a)
      R = a[L], G = n[L], !a.hasOwnProperty(L) || R === G || R == null && G == null || qt(t, e, L, R, a, G);
  }
  function K1(t) {
    switch (t) {
      case "css":
      case "script":
      case "font":
      case "img":
      case "image":
      case "input":
      case "link":
        return !0;
      default:
        return !1;
    }
  }
  function r5() {
    if (typeof performance.getEntriesByType == "function") {
      for (var t = 0, e = 0, n = performance.getEntriesByType("resource"), a = 0; a < n.length; a++) {
        var s = n[a], u = s.transferSize, d = s.initiatorType, v = s.duration;
        if (u && v && K1(d)) {
          for (d = 0, v = s.responseEnd, a += 1; a < n.length; a++) {
            var T = n[a], D = T.startTime;
            if (D > v) break;
            var q = T.transferSize, L = T.initiatorType;
            q && K1(L) && (T = T.responseEnd, d += q * (T < v ? 1 : (v - D) / (T - D)));
          }
          if (--a, e += 8 * (u + d) / (s.duration / 1e3), t++, 10 < t) break;
        }
      }
      if (0 < t) return e / t / 1e6;
    }
    return navigator.connection && (t = navigator.connection.downlink, typeof t == "number") ? t : 5;
  }
  var uc = null, cc = null;
  function Eo(t) {
    return t.nodeType === 9 ? t : t.ownerDocument;
  }
  function J1(t) {
    switch (t) {
      case "http://www.w3.org/2000/svg":
        return 1;
      case "http://www.w3.org/1998/Math/MathML":
        return 2;
      default:
        return 0;
    }
  }
  function F1(t, e) {
    if (t === 0)
      switch (e) {
        case "svg":
          return 1;
        case "math":
          return 2;
        default:
          return 0;
      }
    return t === 1 && e === "foreignObject" ? 0 : t;
  }
  function I1(t, e, n, a) {
    return n = Eo(
      n
    ).createElement(t), n[Se] = a, n[Le] = e, Ne(n, t, e), ve(n), n;
  }
  function fc(t, e) {
    return t === "textarea" || t === "noscript" || typeof e.children == "string" || typeof e.children == "number" || typeof e.children == "bigint" || typeof e.dangerouslySetInnerHTML == "object" && e.dangerouslySetInnerHTML !== null && e.dangerouslySetInnerHTML.__html != null;
  }
  var hc = null;
  function u5() {
    var t = window.event;
    return t && t.type === "popstate" ? t === hc ? !1 : (hc = t, !0) : (hc = null, !1);
  }
  var dc = typeof setTimeout == "function" ? setTimeout : void 0, c5 = typeof clearTimeout == "function" ? clearTimeout : void 0, W1 = typeof Promise == "function" ? Promise : void 0, $1 = typeof requestAnimationFrame == "function" ? requestAnimationFrame : dc, f5 = typeof queueMicrotask == "function" ? queueMicrotask : typeof W1 < "u" ? function(t) {
    return W1.resolve(null).then(t).catch(h5);
  } : dc;
  function h5(t) {
    setTimeout(function() {
      throw t;
    });
  }
  function Wa(t) {
    return t === "head";
  }
  function P1(t, e) {
    var n = e, a = 0;
    do {
      var s = n.nextSibling;
      if (t.removeChild(n), s && s.nodeType === 8)
        if (n = s.data, n === "/$" || n === "/&") {
          if (a === 0) {
            t.removeChild(s), Oi(e);
            return;
          }
          a--;
        } else if (n === "$" || n === "$?" || n === "$~" || n === "$!" || n === "&")
          a++;
        else if (n === "html")
          wc(
            t.ownerDocument.documentElement
          );
        else if (n === "head") {
          n = t.ownerDocument.head, wc(n);
          for (var u = n.firstChild; u; ) {
            var d = u.nextSibling, v = u.nodeName;
            u[Yi] || v === "SCRIPT" || v === "STYLE" || v === "LINK" && u.rel.toLowerCase() === "stylesheet" || n.removeChild(u), u = d;
          }
        } else
          n === "body" && wc(t.ownerDocument.body);
      n = s;
    } while (n);
    Oi(e);
  }
  function t2(t, e) {
    var n = t;
    t = 0;
    do {
      var a = n.nextSibling;
      if (n.nodeType === 1 ? e ? (n._stashedDisplay = n.style.display, n.style.display = "none") : (n.style.display = n._stashedDisplay || "", n.getAttribute("style") === "" && n.removeAttribute("style")) : n.nodeType === 3 && (e ? (n._stashedText = n.nodeValue, n.nodeValue = "") : n.nodeValue = n._stashedText || ""), a && a.nodeType === 8)
        if (n = a.data, n === "/$") {
          if (t === 0) break;
          t--;
        } else
          n !== "$" && n !== "$?" && n !== "$~" && n !== "$!" || t++;
      n = a;
    } while (n);
  }
  function e2(t, e, n) {
    if (e = CSS.escape(e) !== e ? "r-" + btoa(e).replace(/=/g, "") : e, t.style.viewTransitionName = e, n != null && (t.style.viewTransitionClass = n), n = getComputedStyle(t), n.display === "inline") {
      if (e = t.getClientRects(), e.length === 1) var a = 1;
      else
        for (var s = a = 0; s < e.length; s++) {
          var u = e[s];
          0 < u.width && 0 < u.height && a++;
        }
      a === 1 && (t = t.style, t.display = e.length === 1 ? "inline-block" : "block", t.marginTop = "-" + n.paddingTop, t.marginBottom = "-" + n.paddingBottom);
    }
  }
  function n2(t, e) {
    t = t.style, e = e.style;
    var n = e != null ? e.hasOwnProperty("viewTransitionName") ? e.viewTransitionName : e.hasOwnProperty("view-transition-name") ? e["view-transition-name"] : null : null;
    t.viewTransitionName = n == null || typeof n == "boolean" ? "" : ("" + n).trim(), n = e != null ? e.hasOwnProperty("viewTransitionClass") ? e.viewTransitionClass : e.hasOwnProperty("view-transition-class") ? e["view-transition-class"] : null : null, t.viewTransitionClass = n == null || typeof n == "boolean" ? "" : ("" + n).trim(), t.display === "inline-block" && (e == null ? t.display = t.margin = "" : (n = e.display, t.display = n == null || typeof n == "boolean" ? "" : n, n = e.margin, n != null ? t.margin = n : (n = e.hasOwnProperty("marginTop") ? e.marginTop : e["margin-top"], t.marginTop = n == null || typeof n == "boolean" ? "" : n, e = e.hasOwnProperty("marginBottom") ? e.marginBottom : e["margin-bottom"], t.marginBottom = e == null || typeof e == "boolean" ? "" : e)));
  }
  function d5(t, e, n) {
    return n = n.ownerDocument.defaultView, {
      rect: t,
      abs: e.position === "absolute" || e.position === "fixed",
      clip: e.clipPath !== "none" || e.overflow !== "visible" || e.filter !== "none" || e.mask !== "none" || e.mask !== "none" || e.borderRadius !== "0px",
      view: 0 <= t.bottom && 0 <= t.right && t.top <= n.innerHeight && t.left <= n.innerWidth
    };
  }
  function mc(t) {
    var e = t.getBoundingClientRect(), n = getComputedStyle(t);
    return d5(e, n, t);
  }
  function m5(t) {
    return t.documentElement.clientHeight;
  }
  function g5(t) {
    this.addEventListener("load", t), this.addEventListener("error", t);
  }
  function p5(t, e, n, a, s, u, d, v, T) {
    var D = e.nodeType === 9 ? e : e.ownerDocument;
    try {
      var q = D.startViewTransition({
        update: function() {
          var R = D.defaultView, G = R.navigation && R.navigation.transition, W = D.fonts.status;
          a();
          var lt = [];
          if (W === "loaded" && (m5(D), D.fonts.status === "loading" && lt.push(D.fonts.ready)), W = lt.length, t !== null)
            for (var yt = t.suspenseyImages, _ = 0, N = 0; N < yt.length; N++) {
              var j = yt[N];
              if (!j.complete) {
                var H = j.getBoundingClientRect();
                if (0 < H.bottom && 0 < H.right && H.top < R.innerHeight && H.left < R.innerWidth) {
                  if (_ += S2(j), _ > wr) {
                    lt.length = W;
                    break;
                  }
                  j = new Promise(
                    g5.bind(j)
                  ), lt.push(j);
                }
              }
            }
          if (0 < lt.length)
            return R = Promise.race([
              Promise.all(lt),
              new Promise(function(et) {
                return setTimeout(et, 500);
              })
            ]).then(s, s), (G ? Promise.allSettled([G.finished, R]) : R).then(u, u);
          if (s(), G)
            return G.finished.then(
              u,
              u
            );
          u();
        },
        types: n
      });
      D.__reactViewTransition = q;
      var L = [];
      return q.ready.then(
        function() {
          for (var R = D.documentElement.getAnimations({
            subtree: !0
          }), G = 0; G < R.length; G++) {
            var W = R[G], lt = W.effect, yt = lt.pseudoElement;
            if (yt != null && yt.startsWith("::view-transition")) {
              L.push(W), W = lt.getKeyframes();
              for (var _ = yt = void 0, N = !0, j = 0; j < W.length; j++) {
                var H = W[j], et = H.width;
                if (yt === void 0) yt = et;
                else if (yt !== et) {
                  N = !1;
                  break;
                }
                if (et = H.height, _ === void 0) _ = et;
                else if (_ !== et) {
                  N = !1;
                  break;
                }
                delete H.width, delete H.height, H.transform === "none" && delete H.transform;
              }
              N && yt !== void 0 && _ !== void 0 && (lt.setKeyframes(W), N = getComputedStyle(
                lt.target,
                lt.pseudoElement
              ), N.width !== yt || N.height !== _) && (N = W[0], N.width = yt, N.height = _, N = W[W.length - 1], N.width = yt, N.height = _, lt.setKeyframes(W));
            }
          }
          d();
        },
        function(R) {
          D.__reactViewTransition === q && (D.__reactViewTransition = null);
          try {
            if (typeof R == "object" && R !== null)
              switch (R.name) {
                case "InvalidStateError":
                  (R.message === "View transition was skipped because document visibility state is hidden." || R.message === "Skipping view transition because document visibility state has become hidden." || R.message === "Skipping view transition because viewport size changed." || R.message === "Transition was aborted because of invalid state") && (R = null);
              }
            R !== null && T(R);
          } finally {
            a(), s(), d();
          }
        }
      ), q.finished.finally(function() {
        for (var R = 0; R < L.length; R++)
          L[R].cancel();
        D.__reactViewTransition === q && (D.__reactViewTransition = null), v();
      }), q;
    } catch {
      return a(), s(), d(), null;
    }
  }
  function Cl(t, e) {
    this._scope = document.documentElement, this._selector = "::view-transition-" + t + "(" + e + ")";
  }
  Cl.prototype.animate = function(t, e) {
    return e = typeof e == "number" ? { duration: e } : Y({}, e), e.pseudoElement = this._selector, this._scope.animate(t, e);
  }, Cl.prototype.getAnimations = function() {
    for (var t = this._scope, e = this._selector, n = t.getAnimations({ subtree: !0 }), a = [], s = 0; s < n.length; s++) {
      var u = n[s].effect;
      u !== null && u.target === t && u.pseudoElement === e && a.push(n[s]);
    }
    return a;
  }, Cl.prototype.getComputedStyle = function() {
    return getComputedStyle(this._scope, this._selector);
  };
  function a2(t) {
    return {
      name: t,
      group: new Cl("group", t),
      imagePair: new Cl("image-pair", t),
      old: new Cl("old", t),
      new: new Cl("new", t)
    };
  }
  function rn(t) {
    this._fragmentFiber = t, this._observers = this._eventListeners = null;
  }
  rn.prototype.addEventListener = function(t, e, n) {
    var a = null, s = null;
    if (!(n != null && typeof n != "boolean" && (a = n.signal || null, a !== null && a.aborted))) {
      this._eventListeners === null && (this._eventListeners = []);
      var u = this._eventListeners;
      if (i2(u, t, e, n) === -1) {
        var d = this, v = e;
        n != null && typeof n != "boolean" && n.once === !0 && (v = function(T) {
          d.removeEventListener(
            t,
            e,
            n
          ), typeof e == "function" ? e.call(this, T) : e.handleEvent(T);
        }), a !== null && (s = d.removeEventListener.bind(
          d,
          t,
          e,
          n
        ), a.addEventListener("abort", s, { once: !0 }), s = a.removeEventListener.bind(a, "abort", s)), a = wi(n), u.push({
          type: t,
          listener: e,
          optionsOrUseCapture: n,
          attachedListener: v,
          cleanup: s
        }), p(
          this._fragmentFiber.child,
          !1,
          y5,
          t,
          v,
          a
        );
      }
      this._eventListeners = u;
    }
  };
  function y5(t, e, n, a) {
    return S(t).addEventListener(
      e,
      n,
      a
    ), !1;
  }
  rn.prototype.removeEventListener = function(t, e, n) {
    var a = this._eventListeners;
    if (a !== null && (e = i2(
      a,
      t,
      e,
      n
    ), e !== -1)) {
      var s = a[e];
      n = s.attachedListener;
      var u = s.cleanup;
      s = wi(s.optionsOrUseCapture), p(
        this._fragmentFiber.child,
        !1,
        v5,
        t,
        n,
        s
      ), a.splice(e, 1), u !== null && u();
    }
  };
  function v5(t, e, n, a) {
    return S(t).removeEventListener(
      e,
      n,
      a
    ), !1;
  }
  function wi(t) {
    return t != null && typeof t != "boolean" && (t.once === !0 || t.signal instanceof AbortSignal) ? { capture: t.capture, passive: t.passive } : t;
  }
  function l2(t) {
    return t == null ? "c=0" : typeof t == "boolean" ? "c=" + (t ? "1" : "0") : "c=" + (t.capture ? "1" : "0");
  }
  function i2(t, e, n, a) {
    if (t.length === 0) return -1;
    a = l2(a);
    for (var s = 0; s < t.length; s++) {
      var u = t[s];
      if (u.type === e && u.listener === n && l2(u.optionsOrUseCapture) === a)
        return s;
    }
    return -1;
  }
  rn.prototype.dispatchEvent = function(t) {
    var e = w(
      this._fragmentFiber
    );
    if (e === null) return !0;
    e = S(e);
    var n = this._eventListeners;
    if (n !== null && 0 < n.length || !t.bubbles) {
      var a = e.nodeType === 9 ? e.createComment("") : document.createTextNode("");
      if (n)
        for (var s = 0; s < n.length; s++) {
          var u = n[s];
          a.addEventListener(
            u.type,
            u.attachedListener,
            wi(u.optionsOrUseCapture)
          );
        }
      if (e.appendChild(a), t = a.dispatchEvent(t), n)
        for (s = 0; s < n.length; s++)
          u = n[s], a.removeEventListener(
            u.type,
            u.attachedListener,
            wi(u.optionsOrUseCapture)
          );
      return e.removeChild(a), t;
    }
    return e.dispatchEvent(t);
  }, rn.prototype.focus = function(t) {
    p(
      this._fragmentFiber.child,
      !0,
      o2,
      t,
      void 0,
      void 0
    );
  };
  function o2(t, e) {
    return t.tag === 6 ? !1 : (t = S(t), C5(t, e));
  }
  rn.prototype.focusLast = function(t) {
    var e = [];
    p(
      this._fragmentFiber.child,
      !0,
      gc,
      e,
      void 0,
      void 0
    );
    for (var n = e.length - 1; 0 <= n && !o2(e[n], t); n--) ;
  };
  function gc(t, e) {
    return e.push(t), !1;
  }
  rn.prototype.blur = function() {
    var t = w(
      this._fragmentFiber
    );
    t !== null && (t = S(t), t = Eo(t).activeElement, t !== null && p(
      this._fragmentFiber.child,
      !1,
      x5,
      t,
      void 0,
      void 0
    ));
  };
  function x5(t, e) {
    return t.tag === 6 ? !1 : (t = S(t), t === e || t.contains(e) ? (e.blur(), !0) : !1);
  }
  rn.prototype.observeUsing = function(t) {
    this._observers === null && (this._observers = /* @__PURE__ */ new Set()), this._observers.add(t), p(
      this._fragmentFiber.child,
      !1,
      b5,
      t,
      void 0,
      void 0
    );
  };
  function b5(t, e) {
    return t.tag === 6 || (t = S(t), e.observe(t)), !1;
  }
  rn.prototype.unobserveUsing = function(t) {
    var e = this._observers;
    if (e !== null && e.has(t)) {
      e.delete(t), p(
        this._fragmentFiber.child,
        !1,
        w5,
        t,
        void 0,
        void 0
      );
      for (var n = e = 0; n < Dn.length; n++) {
        var a = Dn[n];
        a.fragmentInstance === this && a.observer === t ? t.unobserve(a.instance) : Dn[e++] = a;
      }
      Dn.length = e;
    }
  };
  function w5(t, e) {
    return t.tag === 6 || (t = S(t), e.unobserve(t)), !1;
  }
  var Dn = [], pc = !1;
  function M5(t, e, n) {
    Dn.push({
      fragmentInstance: t,
      observer: e,
      instance: n
    }), pc || (pc = !0, R5(function() {
      pc = !1;
      var a = Dn;
      Dn = [];
      for (var s = 0; s < a.length; s++) {
        var u = a[s];
        u.observer.unobserve(u.instance);
      }
    }));
  }
  rn.prototype.getClientRects = function() {
    var t = [];
    return p(
      this._fragmentFiber.child,
      !1,
      S5,
      t,
      void 0,
      void 0
    ), t;
  };
  function S5(t, e) {
    if (t.tag === 6) {
      t = t.stateNode;
      var n = t.ownerDocument.createRange();
      n.selectNodeContents(t), e.push.apply(e, n.getClientRects());
    } else
      t = S(t), e.push.apply(e, t.getClientRects());
    return !1;
  }
  rn.prototype.getRootNode = function(t) {
    var e = w(
      this._fragmentFiber
    );
    return e === null ? this : S(e).getRootNode(t);
  }, rn.prototype.compareDocumentPosition = function(t) {
    var e = w(
      this._fragmentFiber
    );
    if (e === null) return Node.DOCUMENT_POSITION_DISCONNECTED;
    var n = [];
    p(
      this._fragmentFiber.child,
      !1,
      gc,
      n,
      void 0,
      void 0
    );
    var a = S(e);
    if (n.length === 0) {
      if (n = a, A(this._fragmentFiber)) {
        t: {
          for (e = this._fragmentFiber.return; e !== null; ) {
            if (e.tag === 4) {
              e = e.stateNode.containerInfo;
              break t;
            }
            if (e.tag === 3 || e.tag === 5 || e.tag === 27)
              break;
            e = e.return;
          }
          e = null;
        }
        e != null && (n = e);
      }
      e = this._fragmentFiber;
      var s = a = n.compareDocumentPosition(t);
      return n === t ? s = Node.DOCUMENT_POSITION_CONTAINS : a & Node.DOCUMENT_POSITION_CONTAINED_BY && (n = M(e)[1], n === null ? s = Node.DOCUMENT_POSITION_PRECEDING : (t = S(n).compareDocumentPosition(
        t
      ), s = t === 0 || t & Node.DOCUMENT_POSITION_FOLLOWING ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING)), s |= Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
    }
    e = S(n[0]), s = S(n[n.length - 1]);
    var u = A(this._fragmentFiber) ? e.parentElement : a;
    if (u == null)
      return Node.DOCUMENT_POSITION_DISCONNECTED;
    a = u.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_CONTAINED_BY, u = u.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_CONTAINED_BY;
    var d = e.compareDocumentPosition(t), v = s.compareDocumentPosition(t), T = d & Node.DOCUMENT_POSITION_CONTAINED_BY || v & Node.DOCUMENT_POSITION_CONTAINED_BY;
    return v = a && u && d & Node.DOCUMENT_POSITION_FOLLOWING && v & Node.DOCUMENT_POSITION_PRECEDING, e = a && e === t || u && s === t || T || v ? Node.DOCUMENT_POSITION_CONTAINED_BY : !a && e === t || !u && s === t ? Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC : d, e & Node.DOCUMENT_POSITION_DISCONNECTED || e & Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC || T5(
      e,
      this._fragmentFiber,
      n[0],
      n[n.length - 1],
      t
    ) ? e : Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
  };
  function T5(t, e, n, a, s) {
    var u = ul(s);
    if (t & Node.DOCUMENT_POSITION_CONTAINED_BY) {
      if (n = !!u)
        t: {
          for (; u !== null; ) {
            if (u.tag === 7 && (u === e || u.alternate === e)) {
              n = !0;
              break t;
            }
            u = u.return;
          }
          n = !1;
        }
      return n;
    }
    if (t & Node.DOCUMENT_POSITION_CONTAINS) {
      if (u === null)
        return u = s.ownerDocument, s === u || s === u.documentElement || s === u.body;
      t: {
        for (u = e, e = w(e); u !== null; ) {
          if (!(u.tag !== 5 && u.tag !== 3 && u.tag !== 27 || u !== e && u.alternate !== e)) {
            u = !0;
            break t;
          }
          u = u.return;
        }
        u = !1;
      }
      return u;
    }
    return t & Node.DOCUMENT_POSITION_PRECEDING ? ((e = !!u) && !(e = u === n) && (e = $(
      n,
      u,
      F
    ), e === null ? e = !1 : (p(
      e,
      !0,
      J,
      u,
      n
    ), u = O, O = null, e = u !== null)), e) : t & Node.DOCUMENT_POSITION_FOLLOWING ? ((e = !!u) && !(e = u === a) && (e = $(
      a,
      u,
      F
    ), e === null ? e = !1 : (p(
      e,
      !0,
      Z,
      u,
      a
    ), u = O, U = O = null, e = u !== null)), e) : !1;
  }
  function s2(t, e) {
    var n = t.ownerDocument.createRange();
    n.selectNodeContents(t), t = n.getBoundingClientRect(), window.scrollTo(
      window.scrollX + t.left,
      e ? window.scrollY + t.top : window.scrollY + t.bottom - window.innerHeight
    );
  }
  rn.prototype.scrollIntoView = function(t) {
    if (typeof t == "object") throw Error(o(566));
    var e = [];
    p(
      this._fragmentFiber.child,
      !1,
      gc,
      e,
      void 0,
      void 0
    );
    var n = t !== !1;
    if (e.length === 0) {
      var a = M(
        this._fragmentFiber
      );
      if (a = n ? a[1] || a[0] || w(this._fragmentFiber) : a[0] || a[1], a === null) return;
      if (a.tag === 6) {
        t = S(a), s2(t, n);
        return;
      }
      if (a = S(a), a.nodeType !== 9) {
        if (a.nodeType === 11) {
          n = "host" in a ? a.host : null, n !== null && n.scrollIntoView(t);
          return;
        }
        a.scrollIntoView(t);
      }
    }
    for (a = n ? e.length - 1 : 0; a !== (n ? -1 : e.length); ) {
      var s = e[a];
      s.tag === 6 ? (s = S(s), s2(s, n)) : S(s).scrollIntoView(t), a += n ? -1 : 1;
    }
  };
  function E5(t, e) {
    return t = S(t), r2(t, e), !1;
  }
  function r2(t, e) {
    t.reactFragments == null && (t.reactFragments = /* @__PURE__ */ new Set()), t.reactFragments.add(e);
  }
  function u2(t, e) {
    var n = e._eventListeners;
    if (n !== null)
      for (var a = 0; a < n.length; a++) {
        var s = n[a];
        t.addEventListener(
          s.type,
          s.attachedListener,
          wi(s.optionsOrUseCapture)
        );
      }
    t.nodeType !== 3 && (n = e._observers, n !== null && n.forEach(function(u) {
      for (var d = 0, v = 0; v < Dn.length; v++) {
        var T = Dn[v];
        (T.fragmentInstance !== e || T.observer !== u || T.instance !== t) && (Dn[d++] = T);
      }
      Dn.length = d, u.observe(t);
    }), r2(t, e));
  }
  function A5(t, e) {
    var n = e._eventListeners;
    if (n !== null)
      for (var a = 0; a < n.length; a++) {
        var s = n[a];
        t.removeEventListener(
          s.type,
          s.attachedListener,
          wi(s.optionsOrUseCapture)
        );
      }
    t.nodeType !== 3 && (n = e._observers, n !== null && n.forEach(function(u) {
      typeof u.rootMargin == "string" ? M5(
        e,
        u,
        t
      ) : u.unobserve(t);
    }), t.reactFragments != null && t.reactFragments.delete(e));
  }
  function yc(t) {
    var e = t.firstChild;
    for (e && e.nodeType === 10 && (e = e.nextSibling); e; ) {
      var n = e;
      switch (e = e.nextSibling, n.nodeName) {
        case "HTML":
        case "HEAD":
        case "BODY":
          yc(n), us(n);
          continue;
        case "SCRIPT":
        case "STYLE":
          continue;
        case "LINK":
          if (n.rel.toLowerCase() === "stylesheet") continue;
      }
      t.removeChild(n);
    }
  }
  function O5(t, e, n, a) {
    for (; t.nodeType === 1; ) {
      var s = n;
      if (t.nodeName.toLowerCase() !== e.toLowerCase()) {
        if (!a && (t.nodeName !== "INPUT" || t.type !== "hidden"))
          break;
      } else if (a) {
        if (!t[Yi])
          switch (e) {
            case "meta":
              if (!t.hasAttribute("itemprop")) break;
              return t;
            case "link":
              if (u = t.getAttribute("rel"), u === "stylesheet" && t.hasAttribute("data-precedence"))
                break;
              if (u !== s.rel || t.getAttribute("href") !== (s.href == null || s.href === "" ? null : s.href) || t.getAttribute("crossorigin") !== (s.crossOrigin == null ? null : s.crossOrigin) || t.getAttribute("title") !== (s.title == null ? null : s.title))
                break;
              return t;
            case "style":
              if (t.hasAttribute("data-precedence")) break;
              return t;
            case "script":
              if (u = t.getAttribute("src"), (u !== (s.src == null ? null : s.src) || t.getAttribute("type") !== (s.type == null ? null : s.type) || t.getAttribute("crossorigin") !== (s.crossOrigin == null ? null : s.crossOrigin)) && u && t.hasAttribute("async") && !t.hasAttribute("itemprop"))
                break;
              return t;
            default:
              return t;
          }
      } else if (e === "input" && t.type === "hidden") {
        var u = s.name == null ? null : "" + s.name;
        if (s.type === "hidden" && t.getAttribute("name") === u)
          return t;
      } else return t;
      if (t = bn(t.nextSibling), t === null) break;
    }
    return null;
  }
  function N5(t, e, n) {
    if (e === "") return null;
    for (; t.nodeType !== 3; )
      if ((t.nodeType !== 1 || t.nodeName !== "INPUT" || t.type !== "hidden") && !n || (t = bn(t.nextSibling), t === null)) return null;
    return t;
  }
  function c2(t, e) {
    for (; t.nodeType !== 8; )
      if ((t.nodeType !== 1 || t.nodeName !== "INPUT" || t.type !== "hidden") && !e || (t = bn(t.nextSibling), t === null)) return null;
    return t;
  }
  function vc(t) {
    return t.data === "$?" || t.data === "$~";
  }
  function xc(t) {
    return t.data === "$!" || t.data === "$?" && t.ownerDocument.readyState !== "loading";
  }
  function z5(t, e) {
    var n = t.ownerDocument;
    if (t.data === "$~") t._reactRetry = e;
    else if (t.data !== "$?" || n.readyState !== "loading")
      e();
    else {
      var a = function() {
        e(), n.removeEventListener("DOMContentLoaded", a);
      };
      n.addEventListener("DOMContentLoaded", a), t._reactRetry = a;
    }
  }
  function bn(t) {
    for (; t != null; t = t.nextSibling) {
      var e = t.nodeType;
      if (e === 1 || e === 3) break;
      if (e === 8) {
        if (e = t.data, e === "$" || e === "$!" || e === "$?" || e === "$~" || e === "&" || e === "F!" || e === "F")
          break;
        if (e === "/$" || e === "/&") return null;
      }
    }
    return t;
  }
  var bc = null;
  function f2(t) {
    t = t.nextSibling;
    for (var e = 0; t; ) {
      if (t.nodeType === 8) {
        var n = t.data;
        if (n === "/$" || n === "/&") {
          if (e === 0)
            return bn(t.nextSibling);
          e--;
        } else
          n !== "$" && n !== "$!" && n !== "$?" && n !== "$~" && n !== "&" || e++;
      }
      t = t.nextSibling;
    }
    return null;
  }
  function h2(t) {
    t = t.previousSibling;
    for (var e = 0; t; ) {
      if (t.nodeType === 8) {
        var n = t.data;
        if (n === "$" || n === "$!" || n === "$?" || n === "$~" || n === "&") {
          if (e === 0) return t;
          e--;
        } else n !== "/$" && n !== "/&" || e++;
      }
      t = t.previousSibling;
    }
    return null;
  }
  function C5(t, e) {
    function n() {
      a = !0;
    }
    if (t.ownerDocument.activeElement === t) return !0;
    var a = !1;
    try {
      t.ownerDocument.addEventListener("focus", n, !0), (t.focus || HTMLElement.prototype.focus).call(t, e);
    } finally {
      t.ownerDocument.removeEventListener("focus", n, !0);
    }
    return a;
  }
  function R5(t) {
    $1(function() {
      $1(function(e) {
        return t(e);
      });
    });
  }
  function d2(t, e, n) {
    switch (e = Eo(n), t) {
      case "html":
        if (t = e.documentElement, !t) throw Error(o(452));
        return t;
      case "head":
        if (t = e.head, !t) throw Error(o(453));
        return t;
      case "body":
        if (t = e.body, !t) throw Error(o(454));
        return t;
      default:
        throw Error(o(451));
    }
  }
  function m2(t, e, n) {
    for (var a in n) {
      var s = n[a];
      n.hasOwnProperty(a) && s != null && qt(t, e, a, null, o5, s);
    }
    n.dangerouslySetInnerHTML != null && (t.textContent = ""), t.onclick === Zn && (t.onclick = null), us(t);
  }
  function wc(t) {
    for (var e = t.attributes; e.length; )
      t.removeAttributeNode(e[0]);
    us(t);
  }
  var wn = /* @__PURE__ */ new Map(), g2 = /* @__PURE__ */ new Set();
  function Ao(t) {
    if (typeof t.getRootNode == "function") {
      var e = t.getRootNode();
      if (e.nodeType === 9 || e.nodeType === 11) return e;
    }
    return t.nodeType === 9 ? t : t.ownerDocument;
  }
  var wa = dt.d;
  dt.d = {
    f: _5,
    r: D5,
    D: k5,
    C: B5,
    L: j5,
    m: U5,
    X: q5,
    S: G5,
    M: H5
  };
  function _5() {
    var t = wa.f(), e = hr();
    return t || e;
  }
  function D5(t) {
    var e = Hl(t);
    e !== null && e.tag === 5 && e.type === "form" ? yd(e) : wa.r(t);
  }
  var Mi = typeof document > "u" ? null : document;
  function p2(t, e, n) {
    var a = Mi;
    if (a && typeof e == "string" && e) {
      var s = dn(e);
      s = 'link[rel="' + t + '"][href="' + s + '"]', typeof n == "string" && (s += '[crossorigin="' + n + '"]'), g2.has(s) || (g2.add(s), t = { rel: t, crossOrigin: n, href: e }, a.querySelector(s) === null && (e = a.createElement("link"), Ne(e, "link", t), ve(e), a.head.appendChild(e)));
    }
  }
  function k5(t) {
    wa.D(t), p2("dns-prefetch", t, null);
  }
  function B5(t, e) {
    wa.C(t, e), p2("preconnect", t, e);
  }
  function j5(t, e, n) {
    wa.L(t, e, n);
    var a = Mi;
    if (a && t && e) {
      var s = 'link[rel="preload"][as="' + dn(e) + '"]';
      e === "image" && n && n.imageSrcSet ? (s += '[imagesrcset="' + dn(
        n.imageSrcSet
      ) + '"]', typeof n.imageSizes == "string" && (s += '[imagesizes="' + dn(
        n.imageSizes
      ) + '"]')) : s += '[href="' + dn(t) + '"]';
      var u = s;
      switch (e) {
        case "style":
          u = Si(t);
          break;
        case "script":
          u = Ti(t);
      }
      if (!(wn.has(u) || (t = Y(
        {
          rel: "preload",
          href: e === "image" && n && n.imageSrcSet ? void 0 : t,
          as: e
        },
        n
      ), wn.set(u, t), a.querySelector(s) !== null || e === "style" && a.querySelector(Oo(u)) || e === "script" && a.querySelector(No(u))))) {
        var d = a.createElement("link");
        Ne(d, "link", t), e === "style" && (d[rs] = !0, d.onload = d.onerror = function() {
          zf(d);
        }), ve(d), a.head.appendChild(d);
      }
    }
  }
  function U5(t, e) {
    wa.m(t, e);
    var n = Mi;
    if (n && t) {
      var a = e && typeof e.as == "string" ? e.as : "script", s = 'link[rel="modulepreload"][as="' + dn(a) + '"][href="' + dn(t) + '"]', u = s;
      switch (a) {
        case "audioworklet":
        case "paintworklet":
        case "serviceworker":
        case "sharedworker":
        case "worker":
        case "script":
          u = Ti(t);
      }
      if (!wn.has(u) && (t = Y({ rel: "modulepreload", href: t }, e), wn.set(u, t), n.querySelector(s) === null)) {
        switch (a) {
          case "audioworklet":
          case "paintworklet":
          case "serviceworker":
          case "sharedworker":
          case "worker":
          case "script":
            if (n.querySelector(No(u)))
              return;
        }
        a = n.createElement("link"), Ne(a, "link", t), ve(a), n.head.appendChild(a);
      }
    }
  }
  function G5(t, e, n) {
    wa.S(t, e, n);
    var a = Mi;
    if (a && t) {
      var s = Ll(a).hoistableStyles, u = Si(t);
      e = e || "default";
      var d = s.get(u);
      if (!d) {
        var v = { loading: 0, preload: null };
        if (d = a.querySelector(
          Oo(u)
        ))
          v.loading = 5;
        else {
          t = Y(
            { rel: "stylesheet", href: t, "data-precedence": e },
            n
          ), (n = wn.get(u)) && Mc(t, n);
          var T = d = a.createElement("link");
          ve(T), Ne(T, "link", t), T._p = new Promise(function(D, q) {
            T.onload = D, T.onerror = q;
          }), T.addEventListener("load", function() {
            v.loading |= 1;
          }), T.addEventListener("error", function() {
            v.loading |= 2;
          }), v.loading |= 4, xr(d, e, a);
        }
        d = {
          type: "stylesheet",
          instance: d,
          count: 1,
          state: v
        }, s.set(u, d);
      }
    }
  }
  function q5(t, e) {
    wa.X(t, e);
    var n = Mi;
    if (n && t) {
      var a = Ll(n).hoistableScripts, s = Ti(t), u = a.get(s);
      u || (u = n.querySelector(No(s)), u || (t = Y({ src: t, async: !0 }, e), (e = wn.get(s)) && Sc(t, e), u = n.createElement("script"), ve(u), Ne(u, "link", t), n.head.appendChild(u)), u = {
        type: "script",
        instance: u,
        count: 1,
        state: null
      }, a.set(s, u));
    }
  }
  function H5(t, e) {
    wa.M(t, e);
    var n = Mi;
    if (n && t) {
      var a = Ll(n).hoistableScripts, s = Ti(t), u = a.get(s);
      u || (u = n.querySelector(No(s)), u || (t = Y({ src: t, async: !0, type: "module" }, e), (e = wn.get(s)) && Sc(t, e), u = n.createElement("script"), ve(u), Ne(u, "link", t), n.head.appendChild(u)), u = {
        type: "script",
        instance: u,
        count: 1,
        state: null
      }, a.set(s, u));
    }
  }
  function y2(t, e, n, a) {
    var s = (s = Na.current) ? Ao(s) : null;
    if (!s) throw Error(o(446));
    switch (t) {
      case "meta":
      case "title":
        return null;
      case "style":
        return typeof n.precedence == "string" && typeof n.href == "string" ? (n = Si(n.href), e = Ll(
          s
        ).hoistableStyles, a = e.get(n), a || (a = {
          type: "style",
          instance: null,
          count: 0,
          state: null
        }, e.set(n, a)), a) : { type: "void", instance: null, count: 0, state: null };
      case "link":
        if (n.rel === "stylesheet" && typeof n.href == "string" && typeof n.precedence == "string") {
          t = Si(n.href);
          var u = Ll(
            s
          ).hoistableStyles, d = u.get(t);
          if (d || (s = s.ownerDocument || s, d = {
            type: "stylesheet",
            instance: null,
            count: 0,
            state: { loading: 0, preload: null }
          }, u.set(t, d), (u = s.querySelector(
            Oo(t)
          )) ? u._p || (d.instance = u, d.state.loading = 5) : (u = wn.get(t), u || (u = {
            rel: "preload",
            as: "style",
            href: n.href,
            crossOrigin: n.crossOrigin,
            integrity: n.integrity,
            media: n.media,
            hrefLang: n.hrefLang,
            referrerPolicy: n.referrerPolicy
          }, wn.set(t, u)), L5(
            s,
            t,
            u,
            d.state
          ))), e && a === null)
            throw Error(o(528, ""));
          return d;
        }
        if (e && a !== null)
          throw Error(o(529, ""));
        return null;
      case "script":
        return e = n.async, n = n.src, typeof n == "string" && e && typeof e != "function" && typeof e != "symbol" ? (n = Ti(n), e = Ll(
          s
        ).hoistableScripts, a = e.get(n), a || (a = {
          type: "script",
          instance: null,
          count: 0,
          state: null
        }, e.set(n, a)), a) : { type: "void", instance: null, count: 0, state: null };
      default:
        throw Error(o(444, t));
    }
  }
  function Si(t) {
    return 'href="' + dn(t) + '"';
  }
  function Oo(t) {
    return 'link[rel="stylesheet"][' + t + "]";
  }
  function v2(t) {
    return Y({}, t, {
      "data-precedence": t.precedence,
      precedence: null
    });
  }
  function L5(t, e, n, a) {
    if (e = t.querySelector(
      'link[rel="preload"][as="style"][' + e + "]"
    )) {
      if (e[rs] !== !0) {
        a.loading = 1;
        return;
      }
    } else
      e = t.createElement("link"), e[rs] = !0, e.onload = e.onerror = zf.bind(null, e), Ne(e, "link", n), ve(e), t.head.appendChild(e);
    a.preload = e, e.addEventListener("load", function() {
      return a.loading |= 1;
    }), e.addEventListener("error", function() {
      return a.loading |= 2;
    });
  }
  function Ti(t) {
    return '[src="' + dn(t) + '"]';
  }
  function No(t) {
    return "script[async]" + t;
  }
  function x2(t, e, n) {
    if (e.count++, e.instance === null)
      switch (e.type) {
        case "style":
          var a = t.querySelector(
            'style[data-href~="' + dn(n.href) + '"]'
          );
          if (a)
            return e.instance = a, ve(a), a;
          var s = Y({}, n, {
            "data-href": n.href,
            "data-precedence": n.precedence,
            href: null,
            precedence: null
          });
          return a = (t.ownerDocument || t).createElement(
            "style"
          ), ve(a), Ne(a, "style", s), xr(a, n.precedence, t), e.instance = a;
        case "stylesheet":
          s = Si(n.href);
          var u = t.querySelector(
            Oo(s)
          );
          if (u)
            return e.state.loading |= 4, e.instance = u, ve(u), u;
          a = v2(n), (s = wn.get(s)) && Mc(a, s), u = (t.ownerDocument || t).createElement("link"), ve(u);
          var d = u;
          return d._p = new Promise(function(v, T) {
            d.onload = v, d.onerror = T;
          }), Ne(u, "link", a), e.state.loading |= 4, xr(u, n.precedence, t), e.instance = u;
        case "script":
          return u = Ti(n.src), (s = t.querySelector(
            No(u)
          )) ? (e.instance = s, ve(s), s) : (a = n, (s = wn.get(u)) && (a = Y({}, n), Sc(a, s)), t = t.ownerDocument || t, s = t.createElement("script"), ve(s), Ne(s, "link", a), t.head.appendChild(s), e.instance = s);
        case "void":
          return null;
        default:
          throw Error(o(443, e.type));
      }
    else
      e.type === "stylesheet" && (e.state.loading & 4) === 0 && (a = e.instance, e.state.loading |= 4, xr(a, n.precedence, t));
    return e.instance;
  }
  function xr(t, e, n) {
    for (var a = n.querySelectorAll(
      'link[rel="stylesheet"][data-precedence],style[data-precedence]'
    ), s = a.length ? a[a.length - 1] : null, u = s, d = 0; d < a.length; d++) {
      var v = a[d];
      if (v.dataset.precedence === e) u = v;
      else if (u !== s) break;
    }
    u ? u.parentNode.insertBefore(t, u.nextSibling) : (e = n.nodeType === 9 ? n.head : n, e.insertBefore(t, e.firstChild));
  }
  function Mc(t, e) {
    t.crossOrigin == null && (t.crossOrigin = e.crossOrigin), t.referrerPolicy == null && (t.referrerPolicy = e.referrerPolicy), t.title == null && (t.title = e.title);
  }
  function Sc(t, e) {
    t.crossOrigin == null && (t.crossOrigin = e.crossOrigin), t.referrerPolicy == null && (t.referrerPolicy = e.referrerPolicy), t.integrity == null && (t.integrity = e.integrity);
  }
  var br = null;
  function b2(t, e, n) {
    if (br === null) {
      var a = /* @__PURE__ */ new Map(), s = br = /* @__PURE__ */ new Map();
      s.set(n, a);
    } else
      s = br, a = s.get(n), a || (a = /* @__PURE__ */ new Map(), s.set(n, a));
    if (a.has(t)) return a;
    for (a.set(t, null), n = n.getElementsByTagName(t), s = 0; s < n.length; s++) {
      var u = n[s];
      if (!(u[Yi] || u[Se] || t === "link" && u.getAttribute("rel") === "stylesheet") && u.namespaceURI !== "http://www.w3.org/2000/svg") {
        var d = u.getAttribute(e) || "";
        d = t + d;
        var v = a.get(d);
        v ? v.push(u) : a.set(d, [u]);
      }
    }
    return a;
  }
  function Tc(t, e, n) {
    t = t.ownerDocument || t, t.head.insertBefore(
      n,
      e === "title" ? t.querySelector("head > title") : null
    );
  }
  function Y5(t, e, n) {
    if (n === 1 || e.itemProp != null) return !1;
    switch (t) {
      case "meta":
      case "title":
        return !0;
      case "style":
        if (typeof e.precedence != "string" || typeof e.href != "string" || e.href === "")
          break;
        return !0;
      case "link":
        if (typeof e.rel != "string" || typeof e.href != "string" || e.href === "" || e.onLoad || e.onError)
          break;
        switch (e.rel) {
          case "stylesheet":
            return t = e.disabled, typeof e.precedence == "string" && t == null;
          default:
            return !0;
        }
      case "script":
        if (e.async && typeof e.async != "function" && typeof e.async != "symbol" && !e.onLoad && !e.onError && e.src && typeof e.src == "string")
          return !0;
    }
    return !1;
  }
  function w2(t, e) {
    return t === "img" && e.src != null && e.src !== "" && e.onLoad == null && e.loading !== "lazy";
  }
  function M2(t) {
    return !(t.type === "stylesheet" && (t.state.loading & 3) === 0);
  }
  function S2(t) {
    return (t.width || 100) * (t.height || 100) * (typeof devicePixelRatio == "number" ? devicePixelRatio : 1) * 0.25;
  }
  function T2(t, e) {
    typeof e.decode == "function" && (t.imgCount++, e.complete || (t.imgBytes += S2(e), t.suspenseyImages.push(e)), t = Z5.bind(t), e.decode().then(t, t));
  }
  function V5(t, e, n, a) {
    if (n.type === "stylesheet" && (typeof a.media != "string" || matchMedia(a.media).matches !== !1) && (n.state.loading & 4) === 0) {
      if (n.instance === null) {
        var s = Si(a.href), u = e.querySelector(
          Oo(s)
        );
        if (u) {
          e = u._p, e !== null && typeof e == "object" && typeof e.then == "function" && (t.count++, t = zo.bind(t), e.then(t, t)), n.state.loading |= 4, n.instance = u, ve(u);
          return;
        }
        u = e.ownerDocument || e, a = v2(a), (s = wn.get(s)) && Mc(a, s), u = u.createElement("link"), ve(u);
        var d = u;
        d._p = new Promise(function(v, T) {
          d.onload = v, d.onerror = T;
        }), Ne(u, "link", a), n.instance = u;
      }
      t.stylesheets === null && (t.stylesheets = /* @__PURE__ */ new Map()), t.stylesheets.set(n, e), (e = n.state.preload) && (n.state.loading & 3) === 0 && (t.count++, n = zo.bind(t), e.addEventListener("load", n), e.addEventListener("error", n));
    }
  }
  var wr = 0;
  function X5(t, e) {
    return t.stylesheets && t.count === 0 && Sr(t, t.stylesheets), 0 < t.count || 0 < t.imgCount ? function(n) {
      var a = setTimeout(function() {
        if (t.stylesheets && Sr(t, t.stylesheets), t.unsuspend) {
          var u = t.unsuspend;
          t.unsuspend = null, u();
        }
      }, 6e4 + e);
      0 < t.imgBytes && wr === 0 && (wr = 62500 * r5());
      var s = setTimeout(
        function() {
          if (t.waitingForImages = !1, t.count === 0 && (t.stylesheets && Sr(t, t.stylesheets), t.unsuspend)) {
            var u = t.unsuspend;
            t.unsuspend = null, u();
          }
        },
        (t.imgBytes > wr ? 50 : 800) + e
      );
      return t.unsuspend = n, function() {
        t.unsuspend = null, clearTimeout(a), clearTimeout(s);
      };
    } : null;
  }
  function E2(t) {
    if (t.count === 0 && (t.imgCount === 0 || !t.waitingForImages)) {
      if (t.stylesheets) Sr(t, t.stylesheets);
      else if (t.unsuspend) {
        var e = t.unsuspend;
        t.unsuspend = null, e();
      }
    }
  }
  function zo() {
    this.count--, E2(this);
  }
  function Z5() {
    this.imgCount--, E2(this);
  }
  var Mr = null;
  function Sr(t, e) {
    t.stylesheets = null, t.unsuspend !== null && (t.count++, Mr = /* @__PURE__ */ new Map(), e.forEach(Q5, t), Mr = null, zo.call(t));
  }
  function Q5(t, e) {
    if (!(e.state.loading & 4)) {
      var n = Mr.get(t);
      if (n) var a = n.get(null);
      else {
        n = /* @__PURE__ */ new Map(), Mr.set(t, n);
        for (var s = t.querySelectorAll(
          "link[data-precedence],style[data-precedence]"
        ), u = 0; u < s.length; u++) {
          var d = s[u];
          (d.nodeName === "LINK" || d.getAttribute("media") !== "not all") && (n.set(d.dataset.precedence, d), a = d);
        }
        a && n.set(null, a);
      }
      s = e.instance, d = s.getAttribute("data-precedence"), u = n.get(d) || a, u === a && n.set(null, s), n.set(d, s), this.count++, a = zo.bind(this), s.addEventListener("load", a), s.addEventListener("error", a), u ? u.parentNode.insertBefore(s, u.nextSibling) : (t = t.nodeType === 9 ? t.head : t, t.insertBefore(s, t.firstChild)), e.state.loading |= 4;
    }
  }
  var Ei = {
    $$typeof: tt,
    Provider: null,
    Consumer: null,
    _currentValue: oa,
    _currentValue2: oa,
    _threadCount: 0
  };
  function K5(t, e, n, a, s, u, d, v, T) {
    this.tag = 1, this.containerInfo = t, this.pingCache = this.current = this.pendingChildren = null, this.timeoutHandle = -1, this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null, this.callbackPriority = 0, this.expirationTimes = lu(-1), this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0, this.entanglements = lu(0), this.hiddenUpdates = lu(null), this.identifierPrefix = a, this.onUncaughtError = s, this.onCaughtError = u, this.onRecoverableError = d, this.pooledCache = null, this.pooledCacheLanes = 0, this.formState = T, this.transitionTypes = null, this.incompleteTransitions = /* @__PURE__ */ new Map();
  }
  function A2(t, e, n, a, s, u, d, v, T, D, q, L) {
    return t = new K5(
      t,
      e,
      n,
      d,
      T,
      D,
      q,
      L,
      v
    ), e = 1, u === !0 && (e |= 24), u = Ye(3, null, null, e), t.current = u, u.stateNode = t, e = qu(), e.refCount++, t.pooledCache = e, e.refCount++, u.memoizedState = {
      element: a,
      isDehydrated: n,
      cache: e
    }, Vu(u), t;
  }
  function O2(t) {
    return t ? (t = Wl, t) : Wl;
  }
  function N2(t, e, n, a, s, u) {
    s = O2(s), a.context === null ? a.context = s : a.pendingContext = s, a = qa(e), a.payload = { element: n }, u = u === void 0 ? null : u, u !== null && (a.callback = u), n = Ha(t, a, e), n !== null && (Qe(n, t, e), io(n, t, e));
  }
  function z2(t, e) {
    if (t = t.memoizedState, t !== null && t.dehydrated !== null) {
      var n = t.retryLane;
      t.retryLane = n !== 0 && n < e ? n : e;
    }
  }
  function Ec(t, e) {
    z2(t, e), (t = t.alternate) && z2(t, e);
  }
  function C2(t) {
    if (t.tag === 13 || t.tag === 31) {
      var e = dl(t, 67108864);
      e !== null && Qe(e, t, 67108864), Ec(t, 67108864);
    }
  }
  function R2(t) {
    if (t.tag === 13 || t.tag === 31) {
      var e = sn();
      e = iu(e);
      var n = dl(t, e);
      n !== null && Qe(n, t, e), Ec(t, e);
    }
  }
  var Ai = !0;
  function J5(t, e, n, a) {
    var s = ot.T;
    ot.T = null;
    var u = dt.p;
    try {
      dt.p = 2, Ac(t, e, n, a);
    } finally {
      dt.p = u, ot.T = s;
    }
  }
  function F5(t, e, n, a) {
    var s = ot.T;
    ot.T = null;
    var u = dt.p;
    try {
      dt.p = 8, Ac(t, e, n, a);
    } finally {
      dt.p = u, ot.T = s;
    }
  }
  function Ac(t, e, n, a) {
    if (Ai) {
      var s = Oc(a);
      if (s === null)
        sc(
          t,
          e,
          a,
          Tr,
          n
        ), D2(t, a);
      else if (W5(
        s,
        t,
        e,
        n,
        a
      ))
        a.stopPropagation();
      else if (D2(t, a), e & 4 && -1 < I5.indexOf(t)) {
        for (; s !== null; ) {
          var u = Hl(s);
          if (u !== null)
            switch (u.tag) {
              case 3:
                if (u = u.stateNode, u.current.memoizedState.isDehydrated) {
                  var d = rl(u.pendingLanes);
                  if (d !== 0) {
                    var v = u;
                    for (v.pendingLanes |= 2, v.entangledLanes |= 2; d; ) {
                      var T = 1 << 31 - Pe(d);
                      v.entanglements[1] |= T, d &= ~T;
                    }
                    ea(u), (Rt & 6) === 0 && (ur = We() + 500, Mo(0));
                  }
                }
                break;
              case 31:
              case 13:
                v = dl(u, 2), v !== null && Qe(v, u, 2), hr(), Ec(u, 2);
            }
          if (u = Oc(a), u === null && sc(
            t,
            e,
            a,
            Tr,
            n
          ), u === s) break;
          s = u;
        }
        s !== null && a.stopPropagation();
      } else
        sc(
          t,
          e,
          a,
          null,
          n
        );
    }
  }
  function Oc(t) {
    return t = hu(t), Nc(t);
  }
  var Tr = null;
  function Nc(t) {
    if (Tr = null, t = ul(t), t !== null) {
      var e = f(t);
      if (e === null) t = null;
      else {
        var n = e.tag;
        if (n === 13) {
          if (t = h(e), t !== null) return t;
          t = null;
        } else if (n === 31) {
          if (t = m(e), t !== null) return t;
          t = null;
        } else if (n === 3) {
          if (e.stateNode.current.memoizedState.isDehydrated)
            return e.tag === 3 ? e.stateNode.containerInfo : null;
          t = null;
        } else e !== t && (t = null);
      }
    }
    return Tr = t, null;
  }
  function _2(t) {
    switch (t) {
      case "beforetoggle":
      case "cancel":
      case "click":
      case "close":
      case "contextmenu":
      case "copy":
      case "cut":
      case "auxclick":
      case "dblclick":
      case "dragend":
      case "dragstart":
      case "drop":
      case "focusin":
      case "focusout":
      case "input":
      case "invalid":
      case "keydown":
      case "keypress":
      case "keyup":
      case "mousedown":
      case "mouseup":
      case "paste":
      case "pause":
      case "play":
      case "pointercancel":
      case "pointerdown":
      case "pointerup":
      case "ratechange":
      case "reset":
      case "seeked":
      case "submit":
      case "toggle":
      case "touchcancel":
      case "touchend":
      case "touchstart":
      case "volumechange":
      case "change":
      case "selectionchange":
      case "textInput":
      case "compositionstart":
      case "compositionend":
      case "compositionupdate":
      case "beforeblur":
      case "afterblur":
      case "beforeinput":
      case "blur":
      case "fullscreenchange":
      case "fullscreenerror":
      case "focus":
      case "hashchange":
      case "popstate":
      case "select":
      case "selectstart":
        return 2;
      case "drag":
      case "dragenter":
      case "dragexit":
      case "dragleave":
      case "dragover":
      case "mousemove":
      case "mouseout":
      case "mouseover":
      case "pointermove":
      case "pointerout":
      case "pointerover":
      case "resize":
      case "scroll":
      case "touchmove":
      case "wheel":
      case "mouseenter":
      case "mouseleave":
      case "pointerenter":
      case "pointerleave":
        return 8;
      case "message":
        switch (rg()) {
          case yf:
            return 2;
          case vf:
            return 8;
          case as:
          case ug:
            return 32;
          case xf:
            return 268435456;
          default:
            return 32;
        }
      default:
        return 32;
    }
  }
  var zc = !1, $a = null, Pa = null, tl = null, Co = /* @__PURE__ */ new Map(), Ro = /* @__PURE__ */ new Map(), el = [], I5 = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(
    " "
  );
  function D2(t, e) {
    switch (t) {
      case "focusin":
      case "focusout":
        $a = null;
        break;
      case "dragenter":
      case "dragleave":
        Pa = null;
        break;
      case "mouseover":
      case "mouseout":
        tl = null;
        break;
      case "pointerover":
      case "pointerout":
        Co.delete(e.pointerId);
        break;
      case "gotpointercapture":
      case "lostpointercapture":
        Ro.delete(e.pointerId);
    }
  }
  function _o(t, e, n, a, s, u) {
    return t === null || t.nativeEvent !== u ? (t = {
      blockedOn: e,
      domEventName: n,
      eventSystemFlags: a,
      nativeEvent: u,
      targetContainers: [s]
    }, e !== null && (e = Hl(e), e !== null && C2(e)), t) : (t.eventSystemFlags |= a, e = t.targetContainers, s !== null && e.indexOf(s) === -1 && e.push(s), t);
  }
  function W5(t, e, n, a, s) {
    switch (e) {
      case "focusin":
        return $a = _o(
          $a,
          t,
          e,
          n,
          a,
          s
        ), !0;
      case "dragenter":
        return Pa = _o(
          Pa,
          t,
          e,
          n,
          a,
          s
        ), !0;
      case "mouseover":
        return tl = _o(
          tl,
          t,
          e,
          n,
          a,
          s
        ), !0;
      case "pointerover":
        var u = s.pointerId;
        return Co.set(
          u,
          _o(
            Co.get(u) || null,
            t,
            e,
            n,
            a,
            s
          )
        ), !0;
      case "gotpointercapture":
        return u = s.pointerId, Ro.set(
          u,
          _o(
            Ro.get(u) || null,
            t,
            e,
            n,
            a,
            s
          )
        ), !0;
    }
    return !1;
  }
  function k2(t) {
    var e = ul(t.target);
    if (e !== null) {
      var n = f(e);
      if (n !== null) {
        if (e = n.tag, e === 13) {
          if (e = h(n), e !== null) {
            t.blockedOn = e, Af(t.priority, function() {
              R2(n);
            });
            return;
          }
        } else if (e === 31) {
          if (e = m(n), e !== null) {
            t.blockedOn = e, Af(t.priority, function() {
              R2(n);
            });
            return;
          }
        } else if (e === 3 && n.stateNode.current.memoizedState.isDehydrated) {
          t.blockedOn = n.tag === 3 ? n.stateNode.containerInfo : null;
          return;
        }
      }
    }
    t.blockedOn = null;
  }
  function Er(t) {
    if (t.blockedOn !== null) return !1;
    for (var e = t.targetContainers; 0 < e.length; ) {
      var n = Oc(t.nativeEvent);
      if (n === null) {
        n = t.nativeEvent;
        var a = new n.constructor(
          n.type,
          n
        );
        fu = a, n.target.dispatchEvent(a), fu = null;
      } else
        return e = Hl(n), e !== null && C2(e), t.blockedOn = n, !1;
      e.shift();
    }
    return !0;
  }
  function B2(t, e, n) {
    Er(t) && n.delete(e);
  }
  function $5() {
    zc = !1, $a !== null && Er($a) && ($a = null), Pa !== null && Er(Pa) && (Pa = null), tl !== null && Er(tl) && (tl = null), Co.forEach(B2), Ro.forEach(B2);
  }
  function Ar(t, e) {
    t.blockedOn === e && (t.blockedOn = null, zc || (zc = !0, r.unstable_scheduleCallback(
      r.unstable_NormalPriority,
      $5
    )));
  }
  var Or = null;
  function j2(t) {
    Or !== t && (Or = t, r.unstable_scheduleCallback(
      r.unstable_NormalPriority,
      function() {
        Or === t && (Or = null);
        for (var e = 0; e < t.length; e += 3) {
          var n = t[e], a = t[e + 1], s = t[e + 2];
          if (typeof a != "function") {
            if (Nc(a || n) === null)
              continue;
            break;
          }
          var u = Hl(n);
          u !== null && (t.splice(e, 3), e -= 3, c0(
            u,
            {
              pending: !0,
              data: s,
              method: n.method,
              action: a
            },
            a,
            s
          ));
        }
      }
    ));
  }
  function Oi(t) {
    function e(T) {
      return Ar(T, t);
    }
    $a !== null && Ar($a, t), Pa !== null && Ar(Pa, t), tl !== null && Ar(tl, t), Co.forEach(e), Ro.forEach(e);
    for (var n = 0; n < el.length; n++) {
      var a = el[n];
      a.blockedOn === t && (a.blockedOn = null);
    }
    for (; 0 < el.length && (n = el[0], n.blockedOn === null); )
      k2(n), n.blockedOn === null && el.shift();
    if (n = (t.ownerDocument || t).$$reactFormReplay, n != null)
      for (a = 0; a < n.length; a += 3) {
        var s = n[a], u = n[a + 1], d = s[Le] || null;
        if (typeof u == "function")
          d || j2(n);
        else if (d) {
          var v = null;
          if (u && u.hasAttribute("formAction")) {
            if (s = u, d = u[Le] || null)
              v = d.formAction;
            else if (Nc(s) !== null) continue;
          } else v = d.action;
          typeof v == "function" ? n[a + 1] = v : (n.splice(a, 3), a -= 3), j2(n);
        }
      }
  }
  function U2() {
    function t(u) {
      u.canIntercept && u.info === "react-transition" && u.intercept({
        handler: function() {
          return new Promise(function(d) {
            return s = d;
          });
        },
        focusReset: "manual",
        scroll: "manual"
      });
    }
    function e() {
      s !== null && (s(), s = null), a || setTimeout(n, 20);
    }
    function n() {
      if (!a && !navigation.transition) {
        var u = navigation.currentEntry;
        u && u.url != null && navigation.navigate(u.url, {
          state: u.getState(),
          info: "react-transition",
          history: "replace"
        });
      }
    }
    if (typeof navigation == "object") {
      var a = !1, s = null;
      return navigation.addEventListener("navigate", t), navigation.addEventListener("navigatesuccess", e), navigation.addEventListener("navigateerror", e), setTimeout(n, 100), function() {
        a = !0, navigation.removeEventListener("navigate", t), navigation.removeEventListener("navigatesuccess", e), navigation.removeEventListener("navigateerror", e), s !== null && (s(), s = null);
      };
    }
  }
  function Cc(t) {
    this._internalRoot = t;
  }
  Nr.prototype.render = Cc.prototype.render = function(t) {
    var e = this._internalRoot;
    if (e === null) throw Error(o(409));
    var n = e.current, a = sn();
    N2(n, a, t, e, null, null);
  }, Nr.prototype.unmount = Cc.prototype.unmount = function() {
    var t = this._internalRoot;
    if (t !== null) {
      this._internalRoot = null;
      var e = t.containerInfo;
      N2(t.current, 2, null, t, null, null), hr(), e[ql] = null;
    }
  };
  function Nr(t) {
    this._internalRoot = t;
  }
  Nr.prototype.unstable_scheduleHydration = function(t) {
    if (t) {
      var e = Ef();
      t = { blockedOn: null, target: t, priority: e };
      for (var n = 0; n < el.length && e !== 0 && e < el[n].priority; n++) ;
      el.splice(n, 0, t), n === 0 && k2(t);
    }
  };
  var G2 = l.version;
  if (G2 !== "19.3.1")
    throw Error(
      o(
        527,
        G2,
        "19.3.1"
      )
    );
  dt.findDOMNode = function(t) {
    var e = t._reactInternals;
    if (e === void 0)
      throw typeof t.render == "function" ? Error(o(188)) : (t = Object.keys(t).join(","), Error(o(268, t)));
    return t = x(e), t = t !== null ? y(t) : null, t = t === null ? null : t.stateNode, t;
  };
  var P5 = {
    bundleType: 0,
    version: "19.3.1",
    rendererPackageName: "react-dom",
    currentDispatcherRef: ot,
    reconcilerVersion: "19.3.1"
  };
  if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u") {
    var zr = __REACT_DEVTOOLS_GLOBAL_HOOK__;
    if (!zr.isDisabled && zr.supportsFiber)
      try {
        qi = zr.inject(
          P5
        ), $e = zr;
      } catch {
      }
  }
  return ko.createRoot = function(t, e) {
    if (!c(t)) throw Error(o(299));
    var n = !1, a = "", s = Od, u = Nd, d = zd;
    return e != null && (e.unstable_strictMode === !0 && (n = !0), e.identifierPrefix !== void 0 && (a = e.identifierPrefix), e.onUncaughtError !== void 0 && (s = e.onUncaughtError), e.onCaughtError !== void 0 && (u = e.onCaughtError), e.onRecoverableError !== void 0 && (d = e.onRecoverableError)), e = A2(
      t,
      1,
      !1,
      null,
      null,
      n,
      a,
      null,
      s,
      u,
      d,
      U2
    ), t[ql] = e.current, oc(t), new Cc(e);
  }, ko.hydrateRoot = function(t, e, n) {
    if (!c(t)) throw Error(o(299));
    var a = !1, s = "", u = Od, d = Nd, v = zd, T = null;
    return n != null && (n.unstable_strictMode === !0 && (a = !0), n.identifierPrefix !== void 0 && (s = n.identifierPrefix), n.onUncaughtError !== void 0 && (u = n.onUncaughtError), n.onCaughtError !== void 0 && (d = n.onCaughtError), n.onRecoverableError !== void 0 && (v = n.onRecoverableError), n.formState !== void 0 && (T = n.formState)), e = A2(
      t,
      1,
      !0,
      e,
      n ?? null,
      a,
      s,
      T,
      u,
      d,
      v,
      U2
    ), e.context = O2(null), n = e.current, a = sn(), a = iu(a), s = qa(a), s.callback = null, Ha(n, s, a), n = a, e.current.lanes = n, Li(e, n), ea(e), t[ql] = e.current, oc(t), new Nr(e);
  }, ko.version = "19.3.1", ko;
}
var J2;
function h3() {
  if (J2) return _c.exports;
  J2 = 1;
  function r() {
    if (!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > "u" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != "function"))
      try {
        __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(r);
      } catch (l) {
        console.error(l);
      }
  }
  return r(), _c.exports = f3(), _c.exports;
}
var d3 = h3(), Ln = lf();
const of = {
  dawn: {
    id: "dawn",
    title: "清晨",
    subtitle: "真正的出口",
    story: [
      "閘門升起，天光湧了進來。",
      "平安符在風裡輕輕晃了一下，繩子斷了，像是終於能放手。",
      "你回頭看，隧道只有八百多公尺，一眼就望得到底。"
    ]
  },
  relay: {
    id: "relay",
    title: "交班",
    subtitle: "下一位巡檢員",
    story: [
      "閘門升起，有人先你一步走了出去。",
      "你低頭，身上是那件反光背心，手裡是那張巡檢表。",
      "姓名欄已經填好了，是你的字跡。"
    ]
  },
  again: {
    id: "again",
    title: "02:44",
    subtitle: "回到原點",
    story: ["指針轉回你進來的那一刻。", "引擎聲響起，儀表板亮著，雨還沒停。", "前方是辛亥隧道。你總覺得，好像來過。"]
  }
};
function F2(r, l) {
  const i = [], o = (c, f) => i.push({ label: c, value: Math.round(f) });
  return r.phase !== "ride" && o("穿越隧道", 500), r.phoneOn && o("重獲光源", 500), r.loopProgress >= 3 && o("打破迴圈", 1500), r.codeSolved && o("倒影暗號", 1500), r.powerOn && o("復電", 1500), r.ending === "dawn" && o("清晨結局", 3500), r.ending === "relay" && o("交班結局", 1800), r.ending === "again" && o("02:44 結局", 600), r.ending && o("時間獎勵", Math.max(0, 3e3 - Math.max(0, l - 240) * 4)), r.wrong && o(`失誤 ${r.wrong} 次`, -120 * r.wrong), r.hintCost && o(`提示 ${r.hints} 次`, -r.hintCost), r.faints && o(`失神 ${r.faints} 次`, -400 * r.faints), { total: Math.max(0, i.reduce((c, f) => c + f.value, 0)), lines: i };
}
function _m(r) {
  const l = Math.max(0, Math.floor(r));
  return `${Math.floor(l / 60)}:${String(l % 60).padStart(2, "0")}`;
}
function m3(r, l) {
  return `結局：${r.ending ? of[r.ending].title : "未完成"}｜${_m(l)}｜提示 ${r.hints}｜失誤 ${r.wrong}`;
}
const Dm = Ln.createContext(null), He = () => Ln.useContext(Dm);
function Ie() {
  const { store: r } = He();
  return Ln.useSyncExternalStore(r.subscribe, r.get);
}
const g3 = {
  bag: "M6 8h12l1 12H5L6 8Zm3 0V6a3 3 0 0 1 6 0v2",
  hint: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z",
  view: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  person: "M12 8.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6.5 21v-4.5a5.5 5.5 0 0 1 11 0V21",
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11",
  mute: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM16 9.5l5 5M21 9.5l-5 5",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18"
};
function p3({ name: r }) {
  return /* @__PURE__ */ z.jsx("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", children: /* @__PURE__ */ z.jsx("path", { d: g3[r] }) });
}
function zi(r) {
  return /* @__PURE__ */ z.jsxs("button", { type: "button", className: "xh-icon", "aria-label": r.label, title: r.k ? `${r.label}（${r.k}）` : r.label, "aria-pressed": r.pressed, onClick: r.onClick, children: [
    /* @__PURE__ */ z.jsx(p3, { name: r.icon }),
    r.k && /* @__PURE__ */ z.jsx("kbd", { "aria-hidden": "true", children: r.k })
  ] });
}
function sl({ className: r, label: l, children: i }) {
  const o = Ln.useRef(null);
  return Ln.useEffect(() => o.current?.focus({ preventScroll: !0 }), []), /* @__PURE__ */ z.jsx("div", { ref: o, className: r, role: "dialog", "aria-label": l, tabIndex: -1, style: { outline: "none" }, children: i });
}
function Bl({ title: r, onClose: l }) {
  return /* @__PURE__ */ z.jsxs("div", { className: "xh-head", children: [
    /* @__PURE__ */ z.jsx("h3", { children: r }),
    /* @__PURE__ */ z.jsx(zi, { icon: "close", label: "關閉", onClick: l })
  ] });
}
const km = (r) => r;
function y3() {
  const r = He(), l = Ln.useRef(-1), [i, o] = Ln.useState(null), c = (h, m, g) => {
    const x = h.currentTarget.getBoundingClientRect();
    let y = h.clientX - x.left - m, p = h.clientY - x.top - g;
    const w = Math.hypot(y, p);
    w > 46 && (y *= 46 / w, p *= 46 / w), o({ x: m, y: g, dx: y, dy: p }), r.input.stick.x = Math.abs(y) < 6 ? 0 : y / 46, r.input.stick.y = Math.abs(p) < 6 ? 0 : -p / 46;
  }, f = (h) => {
    h.pointerId === l.current && (l.current = -1, o(null), r.input.stick.x = r.input.stick.y = 0);
  };
  return /* @__PURE__ */ z.jsx(
    "div",
    {
      className: "xh-stick",
      onPointerDown: (h) => {
        if (l.current !== -1) return;
        l.current = h.pointerId, h.currentTarget.setPointerCapture(h.pointerId);
        const m = h.currentTarget.getBoundingClientRect();
        c(h, Math.max(64, h.clientX - m.left), Math.min(m.height - 64, h.clientY - m.top));
      },
      onPointerMove: (h) => i && h.pointerId === l.current && c(h, i.x, i.y),
      onPointerUp: f,
      onPointerCancel: f,
      children: /* @__PURE__ */ z.jsx("i", { style: { left: i?.x ?? 92, top: i?.y ?? "calc(100% - 96px)", opacity: i ? 1 : 0.6, ...km({ "--x": `${i?.dx ?? 0}px`, "--y": `${i?.dy ?? 0}px` }) } })
    }
  );
}
function v3() {
  const r = He(), { riding: l, prompt: i, torch: o, state: c } = Ie(), [f, h] = Ln.useState(!1), m = (g) => ({
    onPointerDown: (x) => {
      x.currentTarget.setPointerCapture(x.pointerId), r.input.buttons[g] = !0;
    },
    onPointerUp: () => r.input.buttons[g] = !1,
    onPointerCancel: () => r.input.buttons[g] = !1,
    onContextMenu: (x) => x.preventDefault()
  });
  return l ? /* @__PURE__ */ z.jsxs("div", { className: "xh-pads", children: [
    /* @__PURE__ */ z.jsx("button", { type: "button", ...m("brake"), children: "煞車" }),
    /* @__PURE__ */ z.jsx("button", { type: "button", className: "big hot", ...m("gas"), children: "油門" })
  ] }) : /* @__PURE__ */ z.jsxs("div", { className: "xh-pads", children: [
    c.phoneOn ? /* @__PURE__ */ z.jsx("button", { type: "button", "aria-pressed": o, onClick: () => r.toggleTorch(), children: "手機燈" }) : /* @__PURE__ */ z.jsx("span", {}),
    /* @__PURE__ */ z.jsx(
      "button",
      {
        type: "button",
        "aria-pressed": f,
        onClick: () => {
          r.input.buttons.run = !f, h(!f);
        },
        children: "快走"
      }
    ),
    /* @__PURE__ */ z.jsx("span", {}),
    /* @__PURE__ */ z.jsx("button", { type: "button", className: `big${i ? " hot" : ""}`, disabled: !i, onClick: () => r.use(), children: "互動" })
  ] });
}
function x3() {
  const r = He(), l = Ie(), { overlay: i, prompt: o, tension: c, touch: f, objective: h, third: m, settings: g } = l, x = c > 75 ? "var(--red)" : c > 45 ? "var(--amber)" : "var(--dim)";
  return /* @__PURE__ */ z.jsxs(z.Fragment, { children: [
    f && !i && /* @__PURE__ */ z.jsxs(z.Fragment, { children: [
      /* @__PURE__ */ z.jsx(y3, {}),
      /* @__PURE__ */ z.jsx(v3, {})
    ] }),
    !i && /* @__PURE__ */ z.jsxs("div", { className: "xh-top", children: [
      /* @__PURE__ */ z.jsxs("div", { className: "xh-goal", children: [
        /* @__PURE__ */ z.jsx("small", { children: "目標" }),
        /* @__PURE__ */ z.jsx("b", { children: h.title })
      ] }),
      /* @__PURE__ */ z.jsxs("div", { className: "xh-tools", children: [
        /* @__PURE__ */ z.jsx(zi, { icon: "hint", label: "提示", k: "H", onClick: () => r.open("hint") }),
        !l.riding && /* @__PURE__ */ z.jsx(zi, { icon: "bag", label: "道具", k: "Tab", onClick: () => r.openBag() }),
        /* @__PURE__ */ z.jsx(zi, { icon: m ? "person" : "view", label: m ? "切換第一人稱" : "切換第三人稱", k: "V", onClick: () => r.toggleView() }),
        /* @__PURE__ */ z.jsx(zi, { icon: g.muted ? "mute" : "sound", label: g.muted ? "開啟聲音" : "靜音", k: "M", onClick: () => r.setSettings({ muted: !g.muted }) }),
        /* @__PURE__ */ z.jsx(zi, { icon: "menu", label: "選單", k: "Esc", onClick: () => r.open("menu") })
      ] })
    ] }),
    !i && !l.riding && !m && o?.id !== "leave" && /* @__PURE__ */ z.jsx("div", { className: "xh-dot" }),
    !i && o && /* @__PURE__ */ z.jsxs("button", { type: "button", className: `xh-prompt${o.id === "leave" ? " low" : ""}`, onClick: () => r.use(), children: [
      !f && /* @__PURE__ */ z.jsx("kbd", { children: "E" }),
      o.label
    ] }),
    !l.riding && !i && /* @__PURE__ */ z.jsxs("div", { className: "xh-tension", role: "meter", "aria-label": "緊張度", "aria-valuenow": c, "aria-valuemin": 0, "aria-valuemax": 100, style: km({ "--p": c / 100, "--c": x }), children: [
      "緊張度",
      /* @__PURE__ */ z.jsx("i", {})
    ] })
  ] });
}
const Bo = new Go();
function Mn(r, l, i, o, c, f) {
  const h = 2 * Math.PI * c / 4, m = Math.max(f - 2 * c, 0), g = Math.PI / 4;
  Bo.copy(l), Bo[o] = 0, Bo.normalize();
  const x = 0.5 * h / (h + m), y = 1 - Bo.angleTo(r) / g;
  return Math.sign(Bo[i]) === 1 ? y * x : m / (h + m) + x + x * (1 - y);
}
class Qr extends e3 {
  /**
   * Constructs a new rounded box geometry.
   *
   * @param {number} [width=1] - The width. That is, the length of the edges parallel to the X axis.
   * @param {number} [height=1] - The height. That is, the length of the edges parallel to the Y axis.
   * @param {number} [depth=1] - The depth. That is, the length of the edges parallel to the Z axis.
   * @param {number} [segments=2] - Number of segments that form the rounded corners.
   * @param {number} [radius=0.1] - The radius of the rounded corners.
   */
  constructor(l = 1, i = 1, o = 1, c = 2, f = 0.1) {
    const h = c * 2 + 1;
    if (f = Math.min(l / 2, i / 2, o / 2, f), super(1, 1, 1, h, h, h), this.type = "RoundedBoxGeometry", this.parameters = {
      width: l,
      height: i,
      depth: o,
      segments: c,
      radius: f
    }, h === 1) return;
    const m = this.toNonIndexed();
    this.index = null, this.attributes.position = m.attributes.position, this.attributes.normal = m.attributes.normal, this.attributes.uv = m.attributes.uv;
    const g = new Go(), x = new Go(), y = new Go(l, i, o).divideScalar(2).subScalar(f), p = this.attributes.position.array, w = this.attributes.normal.array, A = this.attributes.uv.array, M = p.length / 6, E = new Go(), S = 0.5 / h;
    for (let O = 0, U = 0; O < p.length; O += 3, U += 2)
      switch (g.fromArray(p, O), x.copy(g), x.x -= Math.sign(x.x) * S, x.y -= Math.sign(x.y) * S, x.z -= Math.sign(x.z) * S, x.normalize(), p[O + 0] = y.x * Math.sign(g.x) + x.x * f, p[O + 1] = y.y * Math.sign(g.y) + x.y * f, p[O + 2] = y.z * Math.sign(g.z) + x.z * f, w[O + 0] = x.x, w[O + 1] = x.y, w[O + 2] = x.z, Math.floor(O / M)) {
        case 0:
          E.set(1, 0, 0), A[U + 0] = Mn(E, x, "z", "y", f, o), A[U + 1] = 1 - Mn(E, x, "y", "z", f, i);
          break;
        case 1:
          E.set(-1, 0, 0), A[U + 0] = 1 - Mn(E, x, "z", "y", f, o), A[U + 1] = 1 - Mn(E, x, "y", "z", f, i);
          break;
        case 2:
          E.set(0, 1, 0), A[U + 0] = 1 - Mn(E, x, "x", "z", f, l), A[U + 1] = Mn(E, x, "z", "x", f, o);
          break;
        case 3:
          E.set(0, -1, 0), A[U + 0] = 1 - Mn(E, x, "x", "z", f, l), A[U + 1] = 1 - Mn(E, x, "z", "x", f, o);
          break;
        case 4:
          E.set(0, 0, 1), A[U + 0] = 1 - Mn(E, x, "x", "y", f, l), A[U + 1] = 1 - Mn(E, x, "y", "x", f, i);
          break;
        case 5:
          E.set(0, 0, -1), A[U + 0] = Mn(E, x, "x", "y", f, l), A[U + 1] = 1 - Mn(E, x, "y", "x", f, i);
          break;
      }
  }
  /**
   * Factory method for creating an instance of this class from the given
   * JSON object.
   *
   * @param {Object} data - A JSON object representing the serialized geometry.
   * @returns {RoundedBoxGeometry} A new instance.
   */
  static fromJSON(l) {
    return new Qr(
      l.width,
      l.height,
      l.depth,
      l.segments,
      l.radius
    );
  }
}
function Kr(r, l) {
  const i = document.createElement("canvas");
  return i.width = r, i.height = l, { canvas: i, ctx: i.getContext("2d", { willReadFrequently: !0 }) };
}
function Hn(r, l = !1) {
  const i = r[0].index !== null, o = new Set(Object.keys(r[0].attributes)), c = new Set(Object.keys(r[0].morphAttributes)), f = {}, h = {}, m = r[0].morphTargetsRelative, g = new n3();
  g.morphTargetsRelative = m;
  let x = 0;
  for (let y = 0; y < r.length; ++y) {
    const p = r[y];
    let w = 0, A = 0;
    if (i !== (p.index !== null))
      return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + y + ". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."), null;
    for (const M in p.attributes) {
      if (!o.has(M))
        return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + y + '. All geometries must have compatible attributes; make sure "' + M + '" attribute exists among all geometries, or in none of them.'), null;
      f[M] === void 0 && (f[M] = []), f[M].push(p.attributes[M]), w++;
    }
    if (w !== o.size)
      return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + y + ". Make sure all geometries have the same number of attributes."), null;
    if (m !== p.morphTargetsRelative)
      return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + y + ". .morphTargetsRelative must be consistent throughout all geometries."), null;
    for (const M in p.morphAttributes) {
      if (!c.has(M))
        return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + y + ".  .morphAttributes must be consistent throughout all geometries."), null;
      if (p.morphAttributes[M].length !== r[0].morphAttributes[M].length)
        return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + y + '. All geometries must have the same number of morph targets for the "' + M + '" morph attribute.'), null;
      h[M] === void 0 && (h[M] = []), h[M].push(p.morphAttributes[M]), A++;
    }
    if (A !== c.size)
      return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + y + ". Make sure all geometries have the same number of morph attributes."), null;
    if (l) {
      let M;
      if (i)
        M = p.index.count;
      else if (p.attributes.position !== void 0)
        M = p.attributes.position.count;
      else
        return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + y + ". The geometry must have either an index or a position attribute"), null;
      g.addGroup(x, M, y), x += M;
    }
  }
  if (i) {
    let y = 0;
    const p = [];
    for (let w = 0; w < r.length; ++w) {
      const A = r[w].index;
      for (let M = 0; M < A.count; ++M)
        p.push(A.getX(M) + y);
      y += r[w].attributes.position.count;
    }
    g.setIndex(p);
  }
  for (const y in f) {
    const p = I2(f[y]);
    if (!p)
      return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + y + " attribute."), null;
    g.setAttribute(y, p);
  }
  for (const y in h) {
    const p = h[y][0].length;
    if (p !== 0) {
      g.morphAttributes = g.morphAttributes || {}, g.morphAttributes[y] = [];
      for (let w = 0; w < p; ++w) {
        const A = [];
        for (let E = 0; E < h[y].length; ++E)
          A.push(h[y][E][w]);
        const M = I2(A);
        if (!M)
          return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + y + " morphAttribute."), null;
        g.morphAttributes[y].push(M);
      }
    }
  }
  return g;
}
function I2(r) {
  let l, i, o, c = -1, f = 0;
  for (let x = 0; x < r.length; ++x) {
    const y = r[x];
    if (l === void 0 && (l = y.array.constructor), l !== y.array.constructor)
      return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."), null;
    if (i === void 0 && (i = y.itemSize), i !== y.itemSize)
      return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."), null;
    if (o === void 0 && (o = y.normalized), o !== y.normalized)
      return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."), null;
    if (c === -1 && (c = y.gpuType), c !== y.gpuType)
      return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."), null;
    f += y.count * i;
  }
  const h = new l(f), m = new a3(h, i, o);
  let g = 0;
  for (let x = 0; x < r.length; ++x) {
    const y = r[x];
    if (y.isInterleavedBufferAttribute) {
      const p = g / i;
      for (let w = 0, A = y.count; w < A; w++)
        for (let M = 0; M < i; M++) {
          const E = y.getComponent(w, M);
          m.setComponent(w + p, M, E);
        }
    } else
      h.set(y.array, g);
    g += y.count * i;
  }
  return c !== void 0 && (m.gpuType = c), m;
}
function b3(r, l = 1e-4) {
  l = Math.max(l, Number.EPSILON);
  const i = {}, o = r.getIndex(), c = r.getAttribute("position"), f = o ? o.count : c.count;
  let h = 0;
  const m = Object.keys(r.attributes), g = [], x = /* @__PURE__ */ new Map(), y = [], p = ["getX", "getY", "getZ", "getW"], w = l * 0.5, A = Math.log10(1 / l), M = Math.pow(10, A), E = w * M;
  for (let O = 0; O < f; O++) {
    const U = o ? o.getX(O) : O;
    let J = "";
    for (let Z = 0, F = m.length; Z < F; Z++) {
      const $ = m[Z], Y = r.getAttribute($), nt = Y.itemSize;
      for (let ut = 0; ut < nt; ut++)
        J += `${Math.trunc(Y[p[ut]](U) * M + E)},`;
    }
    J in i ? y.push(i[J]) : (g.push(U), i[J] = h, y.push(h), h++);
  }
  const S = r.clone();
  for (const O in r.attributes)
    S.setAttribute(O, W2(r.attributes[O], g, x));
  for (const O in r.morphAttributes)
    S.morphAttributes[O] = r.morphAttributes[O].map((U) => W2(U, g, x));
  return S.setIndex(y), S;
}
function W2(r, l, i = /* @__PURE__ */ new Map()) {
  const o = r.isInterleavedBufferAttribute, c = o ? r.data : r, f = o ? c.stride : r.itemSize;
  let h = o ? i.get(c) : void 0;
  if (h === void 0) {
    const g = new c.array.constructor(l.length * f);
    for (let x = 0; x < l.length; x++)
      for (let y = 0; y < f; y++) g[x * f + y] = c.array[l[x] * f + y];
    h = o ? new c.constructor(g, f, c.meshPerAttribute) : new r.constructor(g, r.itemSize, r.normalized, r.meshPerAttribute), h.setUsage(c.usage), o && i.set(c, h);
  }
  const m = o ? new r.constructor(h, r.itemSize, r.offset, r.normalized) : h;
  return m.name = r.name, o || (m.gpuType = r.gpuType), m;
}
const $2 = new b.Matrix4(), w3 = new b.Quaternion(), M3 = new b.Euler();
class Ft {
  /** 倒角段數；大量重複的隧道零件用 1，近看的道具用 2 */
  constructor(l = 2) {
    this.bevelSteps = l;
  }
  parts = [];
  add(l, i, o = {}) {
    for (const U of Object.keys(l.attributes)) U !== "position" && U !== "normal" && l.deleteAttribute(U);
    l.getAttribute("normal") || l.computeVertexNormals();
    const c = l.index ? l : b3(l, 1e-5);
    c.clearGroups();
    const [f, h, m] = o.at ?? [0, 0, 0], [g, x, y] = o.rot ?? [0, 0, 0], [p, w, A] = o.scale ?? [1, 1, 1];
    $2.compose(new b.Vector3(f, h, m), w3.setFromEuler(M3.set(g, x, y)), new b.Vector3(p, w, A)), c.applyMatrix4($2);
    const M = c.getAttribute("position").count, E = new b.Color(i.color), S = new Float32Array(M * 3), O = new Float32Array(M * 4);
    for (let U = 0; U < M; U++)
      E.toArray(S, U * 3), O[U * 4] = i.rough ?? 0.6, O[U * 4 + 1] = i.metal ?? 0, O[U * 4 + 2] = i.retro ? -i.retro : i.emit ?? 0, O[U * 4 + 3] = i.wear ?? 0.5;
    return c.setAttribute("color", new b.BufferAttribute(S, 3)), c.setAttribute("aSurf", new b.BufferAttribute(O, 4)), this.parts.push(c), this;
  }
  box(l, i, o, c, f, h = 0.012) {
    const m = Math.min(h, l / 2.05, i / 2.05, o / 2.05);
    return this.add(new Qr(l, i, o, this.bevelSteps, m), c, f);
  }
  /** 沒有倒角的薄板，給數量很多又很小的零件用 */
  slab(l, i, o, c, f) {
    return this.add(new b.BoxGeometry(l, i, o), c, f);
  }
  cyl(l, i, o, c, f, h = 20) {
    return this.add(new b.CylinderGeometry(l, i, o, h), c, f);
  }
  /** 沿 Y 軸旋轉的輪廓 */
  lathe(l, i, o, c = 28) {
    return this.add(new b.LatheGeometry(l.map(([f, h]) => new b.Vector2(f, h)), c), i, o);
  }
  tube(l, i, o, c, f = 24) {
    const h = new b.CatmullRomCurve3(l.map((m) => new b.Vector3(...m)));
    return this.add(new b.TubeGeometry(h, f, i, 10), o, c);
  }
  torus(l, i, o, c, f = 40, h = Math.PI * 2) {
    return this.add(new b.TorusGeometry(l, i, 14, f, h), o, c);
  }
  sphere(l, i, o) {
    return this.add(new b.SphereGeometry(l, 24, 16), i, o);
  }
  build() {
    const l = Hn(this.parts);
    return this.parts.forEach((i) => i.dispose()), this.parts.length = 0, l;
  }
}
function jl(r) {
  let l = r >>> 0;
  return () => {
    l = l + 1831565813 >>> 0;
    let i = l;
    return i = Math.imul(i ^ i >>> 15, i | 1), i ^= i + Math.imul(i ^ i >>> 7, i | 61), ((i ^ i >>> 14) >>> 0) / 4294967296;
  };
}
function P2(r, l) {
  const i = [...r];
  for (let o = i.length - 1; o > 0; o--) {
    const c = Math.floor(l() * (o + 1));
    [i[o], i[c]] = [i[c], i[o]];
  }
  return i;
}
const tm = "02:44", em = ["05:12", "05:21", "05:36", "05:43"];
function nm(r) {
  const l = jl(r), i = P2(["2", "3", "4", "5", "7"], l), o = i[0] + i[1], c = i[2] + i[3], f = P2(["drain", "fan", "light"], l);
  return {
    seed: r,
    puddleDigits: o,
    mirrorDigits: c,
    code: o + c,
    breakerOrder: [...f, "gate"],
    shiftTime: em[Math.floor(l() * em.length)]
  };
}
const sf = { drain: "排水", fan: "抽風", light: "照明", gate: "總控" }, S3 = { drain: "退水", fan: "換氣", light: "點燈", gate: "開門" };
function T3(r) {
  const [l, i, o, c] = r.breakerOrder.map((f) => S3[f]);
  return `先${l}，再${i}，後${o}，最後才${c}`;
}
const gt = 48, Gr = 6, On = 2.75, Un = 4.98, Uc = 64, de = { HEAD: 1, PUDDLE_ONLY: 2, NO_REFLECT: 3, MIRROR_ONLY: 4 }, la = String.raw;
class E3 {
  data = new Uint8Array(Uc * 4);
  texture;
  uniforms;
  constructor(l, i) {
    this.texture = new b.DataTexture(this.data, Uc, 1, b.RGBAFormat, b.UnsignedByteType), this.texture.magFilter = this.texture.minFilter = b.LinearFilter, this.texture.needsUpdate = !0, this.uniforms = {
      uLamp: { value: this.texture },
      uLampGain: { value: 92 },
      uBounce: { value: 0.8 },
      uFogBase: { value: new b.Color(35e-4, 32e-4, 34e-4) },
      uScatter: { value: 0.085 },
      uTime: { value: 0 },
      uGrunge: { value: l },
      uFabric: { value: i },
      uFan: { value: 0 },
      /** 唯一的點光源（值班室日光燈或雙黃燈餘光）；w 為照射距離，顏色全 0 時不計算 */
      uBulb: { value: new b.Vector4(0, 0, 0, 1) },
      uBulbColor: { value: new b.Color(0, 0, 0) }
    };
  }
  /** world 是著色器座標中的燈號（可為負），顏色為 0 到 1。 */
  set(l, i, o, c) {
    const f = (l + Uc / 2) * 4;
    f < 0 || f >= this.data.length || (this.data[f] = Math.min(255, i * 255), this.data[f + 1] = Math.min(255, o * 255), this.data[f + 2] = Math.min(255, c * 255), this.data[f + 3] = 255);
  }
  commit() {
    this.texture.needsUpdate = !0;
  }
  dispose() {
    this.texture.dispose();
  }
}
const A3 = la`
uniform sampler2D uLamp; uniform float uLampGain, uBounce, uTime, uScatter; uniform vec3 uFogBase, uBulbColor; uniform vec4 uBulb;
varying vec3 vWPos;
vec3 lampAt(float z){ return texture2D(uLamp, vec2((z / 6. + 32.) / 64., .5)).rgb; }
float inTube(vec3 p){ return 1. - smoothstep(5.12, 5.42, abs(p.x)); }
`, O3 = la`
if (uBulbColor.r + uBulbColor.b > 0.) {
  vec3 d = uBulb.xyz - vWPos;
  float r = length(d);
  if (r < uBulb.w) {
    float edge = saturate(1. - pow(r / uBulb.w, 4.));
    directLight.direction = normalize((viewMatrix * vec4(d, 0.)).xyz);
    directLight.color = uBulbColor * edge * edge / max(pow(r, 1.6), .05);
    directLight.visible = true;
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
}
{
  float tube = inTube(vWPos);
  if (tube > 0.) {
    float cell = floor(vWPos.z / 6.);
    for (int i = -1; i <= 1; i++) {
      float k = cell + float(i);
      vec3 c = texture2D(uLamp, vec2((k + 32.5) / 64., .5)).rgb;
      if (c.r + c.g + c.b < .004) continue;
      float side = mod(k, 2.) < .5 ? 1. : -1.;
      vec3 d = vec3(side * ${On}, ${Un}, k * 6. + 3.) - vWPos;
      float r2 = dot(d, d);
      float w = 1. - min(1., d.z * d.z / 81.);
      vec3 ld = d / sqrt(r2);
      float cone = dot(ld, normalize(vec3(side * .42, 1., 0.)));
      cone = .05 + smoothstep(.05, .85, cone) * .95;
      directLight.direction = normalize((viewMatrix * vec4(ld, 0.)).xyz);
      directLight.color = c * (uLampGain * w * w * cone * tube / max(r2, 1.6));
      directLight.visible = true;
      // 粗糙乾燥的表面幾乎沒有高光，只算漫射就好
      if (material.roughness > .74 && material.metalness < .1) reflectedLight.directDiffuse += saturate(dot(geometryNormal, directLight.direction)) * directLight.color * BRDF_Lambert(material.diffuseContribution);
      else RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
    #if defined( RE_IndirectDiffuse )
      irradiance += lampAt(vWPos.z) * uBounce * tube * (.55 + .45 * smoothstep(0., 1.4, vWPos.y));
    #endif
  }
}
`, N3 = la`
#if NUM_SPOT_LIGHTS > 0
if (retro > 0.) {
  getSpotLightInfo(spotLights[0], geometryPosition, directLight);
  float back = pow(saturate(dot(directLight.direction, geometryViewDir)), 24.);
  totalEmissiveRadiance += retroColor * directLight.color * back * retro;
}
#endif
`, z3 = la`
#ifdef USE_FOG
  float fogFactor = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  float hz = vWPos.z - cameraPosition.z;
  vec3 haze = uFogBase + (lampAt(cameraPosition.z + clamp(hz * .15, -7., 7.)) + lampAt(cameraPosition.z + clamp(hz * .5, -22., 22.)) + lampAt(cameraPosition.z + clamp(hz * .9, -46., 46.))) * uScatter * .333;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, fogFactor);
#endif
`, C3 = la`
  vec3 kn = abs(vKitN);
  vec2 kuv = kn.y > kn.x && kn.y > kn.z ? vKit.xz : (kn.x > kn.z ? vKit.zy : vKit.xy);
  vec3 grime = texture2D(uGrunge, kuv * .43).rgb;
  vec3 grit = texture2D(uGrunge, kuv * 2.7).rgb;
  float wear = vSurf.w;
  diffuseColor.rgb *= mix(1., .5 + grime.r * .72, wear);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .085, .045) * (.5 + grit.b), smoothstep(.62, .95, grime.g * grime.r + grit.g * .25) * wear * .85);
`;
function Ke(r, l, i = {}) {
  const o = i.extra;
  r.onBeforeCompile = (f) => {
    Object.assign(f.uniforms, l.uniforms, o?.uniforms);
    let h = `varying vec3 vWPos;
` + (o?.vertexPars ?? ""), m = "", g = A3 + (o?.fragmentPars ?? ""), x = o?.color ?? "", y = o?.surface ?? "", p = o?.normal ?? "", w = o?.emissive ?? "", A = o?.final ?? "";
    i.kit && (h += `attribute vec4 aSurf; varying vec4 vSurf; varying vec3 vKit, vKitN;
`, m += `vSurf = aSurf; vKit = position; vKitN = normal;
`, g += `uniform sampler2D uGrunge; varying vec4 vSurf; varying vec3 vKit, vKitN;
`, x = C3 + x, y += `roughnessFactor = clamp(vSurf.x + (grime.r - .5) * .34 * wear + (grit.b - .5) * .1, .04, 1.); metalnessFactor = vSurf.y * (1. - smoothstep(.62, .95, grime.g) * wear * .7);
`, w += `totalEmissiveRadiance += diffuseColor.rgb * max(vSurf.z, 0.);
`, p += la`
        if (wear > .01) {
          float h = grit.b * .0009 + grime.g * .0011;
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec3 r1 = cross(py, normal), r2 = cross(normal, px);
          float det = dot(px, r1);
          vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
          normal = normalize(abs(det) * normal - g * wear);
        }`), i.fan && (h += `uniform float uFan;
`, f.vertexShader = f.vertexShader.replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
{ float c = cos(uFan), n = sin(uFan); objectNormal.xy = mat2(c, n, -n, c) * objectNormal.xy; }`).replace("#include <begin_vertex>", `#include <begin_vertex>
{ float c = cos(uFan), n = sin(uFan); transformed.xy = mat2(c, n, -n, c) * transformed.xy; }`)), i.lampGlass && (w += `totalEmissiveRadiance += texture2D(uLamp, vec2((floor(vWPos.z / 6.) + 32.5) / 64., .5)).rgb * 9.;
`), i.detail && (f.uniforms.uDetail = { value: i.detail }, g += `uniform sampler2D uDetail;
`), i.road && (f.uniforms.uPuddle = { value: i.road.puddle }, f.uniforms.uReflect = i.road.reflect, f.uniforms.uReflectMat = i.road.matrix, f.uniforms.uBig = i.road.big, f.uniforms.uHatch = i.road.hatch, g += `uniform sampler2D uPuddle, uReflect, uGrunge; uniform mat4 uReflectMat; uniform vec4 uBig; uniform float uHatch;
`, x += la`
        vec3 worn = texture2D(uGrunge, vWPos.xz * .31).rgb;
        float depth = texture2D(uPuddle, vWPos.xz / 24.).r + smoothstep(1.7, 3.9, abs(vWPos.x)) * .055 - .02;
        vec2 bq = (vWPos.xz - uBig.xy) / uBig.zw;
        depth = max(depth, .75 - dot(bq, bq) * .22 + (worn.r - .5) * .05);
        float water = smoothstep(.565, .6, depth);
        float damp = smoothstep(.43, .575, depth);
        float ax = abs(vWPos.x);
        float line = max(step(abs(ax - .13), .05), step(abs(ax - 3.42), .075));
        float paintMask = line * smoothstep(.18, .5, worn.r * .75 + worn.b * .5);
        float mz = abs(mod(vWPos.z + 24., 48.) - 24.);
        float hatch = uHatch * step(mz, .75) * step(ax, 3.3) * step(.5, fract((vWPos.x + vWPos.z) * .9)) * smoothstep(.12, .45, worn.r * .7 + worn.b * .5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .59, .55), paintMask * .82);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .46, .05), hatch * .9);
        diffuseColor.rgb *= mix(1., .42, damp) * mix(1., .5, water);`, y += `roughnessFactor = mix(mix(mix(roughnessFactor, .58, max(paintMask, hatch)), .46, damp), .08, water);
`, A += la`
        if (damp > .002) {
          vec2 rp = vWPos.xz * 7.;
          vec2 rip = vec2(sin(rp.x + uTime * 1.7) * cos(rp.y * 1.3 - uTime), cos(rp.x * 1.2 - uTime * 1.3) * sin(rp.y + uTime * .8)) * .0016;
          for (int i = 0; i < 2; i++) {
            float fi = float(i);
            vec2 cellId = floor(vWPos.xz / 2.2 + fi * .37);
            float h = fract(sin(dot(cellId, vec2(12.9898, 78.233)) + fi * 4.1) * 43758.5453);
            vec2 q = fract(vWPos.xz / 2.2 + fi * .37) - .5 - (vec2(h, fract(h * 17.3)) - .5) * .5;
            float age = fract(uTime * .45 + h * 7.);
            float r = length(q) * 2.2;
            rip += normalize(q + 1e-4) * sin((r - age * 1.1) * 38.) * exp(-abs(r - age * 1.1) * 13.) * (1. - age) * .0065;
          }
          vec4 pr = uReflectMat * vec4(vWPos, 1.);
          vec2 ruv = pr.xy / pr.w + rip + normal.xz * 0.;
          vec3 rc = texture2D(uReflect, ruv).rgb;
          float nv = saturate(dot(normalize(vViewPosition), normal));
          float fr = .09 + .91 * pow(1. - nv, 3.6);
          vec2 smear = vec2(0., .012);
          vec3 soft = (texture2D(uReflect, ruv + smear).rgb + texture2D(uReflect, ruv - smear).rgb + texture2D(uReflect, ruv + smear * 2.3).rgb + texture2D(uReflect, ruv - smear * 2.3).rgb) * .25;
          outgoingLight = mix(outgoingLight + soft * fr * damp * .3, outgoingLight * (1. - fr) + rc * fr, water);
        }`), f.vertexShader = f.vertexShader.replace("#include <common>", `#include <common>
` + h).replace(
      "#include <project_vertex>",
      la`#include <project_vertex>
      {
        vec4 wq = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        vWPos = (modelMatrix * wq).xyz;
        ${m}
        ${o?.vertex ?? ""}
      }`
    );
    let M = f.fragmentShader.replace("#include <common>", `#include <common>
` + g).replace("#include <color_fragment>", `#include <color_fragment>
` + x).replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
` + y).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
` + w).replace("#include <lights_fragment_begin>", `#include <lights_fragment_begin>
` + O3 + (i.retro ? `{ float retro = 0.; vec3 retroColor = diffuseColor.rgb;
${i.retro}
${N3}}` : "")).replace("#include <fog_fragment>", z3);
    A && (M = M.replace("#include <opaque_fragment>", A + `
#include <opaque_fragment>`)), i.detail ? M = M.replace(
      "#include <normal_fragment_maps>",
      la`
        vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.;
        vec3 fineN = texture2D(uDetail, vNormalMapUv * ${i.road ? "5." : "vec2(11., 8.4)"}).xyz * 2. - 1.;
        mapN.xy = (mapN.xy + fineN.xy * .55) * normalScale;
        ${i.road ? "mapN.xy *= (1. - water) * (1. - damp * .5);" : ""}
        normal = normalize(tbn * mapN);
        ` + p
    ) : M = M.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
` + p), f.fragmentShader = M;
  };
  const c = [i.kit, !!i.detail, i.retro, i.lampGlass, i.fan, !!i.road, o?.key].join("|");
  return r.customProgramCacheKey = () => "xh:" + c, r;
}
const na = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif', _l = '"DFKai-SB","BiauKai","Kaiti TC","Microsoft JhengHei",serif';
function hn(r, l, i, o) {
  const { canvas: c, ctx: f } = Kr(l, i);
  o(f, l, i);
  const h = r.own(new b.CanvasTexture(c));
  return h.colorSpace = b.SRGBColorSpace, h.anisotropy = 4, h;
}
function Gn(r, l, i = 0, o = 0.85, c = b.FrontSide) {
  const f = new b.MeshStandardMaterial({ map: l, roughness: o, side: c });
  return i && (f.emissive = new b.Color(i, i, i), f.emissiveMap = l), r.own(Ke(f, r.field));
}
const kt = (r, l, i, o, c, f, h = _l, m = "left") => {
  r.font = `600 ${c}px ${h}`, r.fillStyle = f, r.textAlign = m, r.textBaseline = "middle", r.fillText(l, i, o);
};
function am(r, l, i, o) {
  r.clearRect(0, 0, l, i), r.beginPath();
  const c = (f) => Math.sin(f * 1.7 + o) * 3 + Math.sin(f * 0.63 + o * 2) * 5 + 9;
  for (let f = 0; f <= 40; f++) r.lineTo(f / 40 * l, c(f));
  for (let f = 0; f <= 50; f++) r.lineTo(l - c(f + 50) - (f > 38 ? (f - 38) * 6 : 0), f / 50 * i);
  for (let f = 40; f >= 0; f--) r.lineTo(f / 40 * l - 40, i - c(f + 100));
  for (let f = 50; f >= 0; f--) r.lineTo(c(f + 150), f / 50 * i);
  r.closePath(), r.fillStyle = "#cfc4a4", r.fill(), r.globalCompositeOperation = "source-atop";
  for (let f = 0; f < 26; f++) {
    const h = (Math.sin(f * 12.9 + o) * 0.5 + 0.5) * l, m = (Math.sin(f * 78.2 + o) * 0.5 + 0.5) * i, g = 30 + f % 7 * 24, x = r.createRadialGradient(h, m, g * 0.3, h, m, g);
    x.addColorStop(0, "rgba(120,84,40,.05)"), x.addColorStop(0.9, "rgba(110,72,30,.17)"), x.addColorStop(1, "rgba(110,72,30,0)"), r.fillStyle = x, r.fillRect(h - g, m - g, g * 2, g * 2);
  }
  r.strokeStyle = "rgba(80,60,30,.22)", r.lineWidth = 3;
  for (const f of [0.33, 0.67])
    r.beginPath(), r.moveTo(0, i * f), r.lineTo(l, i * f + 4), r.stroke();
}
const qr = {
  phone: { name: "舊手機", note: "螢幕有裂痕，沒電了。" },
  powerbank: { name: "行動電源", note: "塞在車廂裡，還剩一點電。" },
  sheet: { name: "破損的巡檢表", note: "正反兩面都有字，拖曳可以翻面。" },
  fuse: { name: "保險絲", note: "陶瓷管保險絲，標示 60A。" },
  amulet: { name: "褪色的平安符", note: "紅布褪成了粉色，背面有字。" }
}, lm = { color: 1382170, rough: 0.38, wear: 0.5 }, im = { color: 11569736, rough: 0.35, metal: 1, wear: 0.6 };
class R3 {
  mesh;
  phoneScreen;
  constructor(l, i) {
    const o = (...k) => {
      const V = new b.Group();
      return V.add(...k), V.traverse((I) => I.castShadow = I.receiveShadow = !0), V;
    }, c = (k) => new b.Mesh(l.own(k.build()), l.kit), f = (k, V, I, tt, B = !1) => {
      const Q = new b.Mesh(l.own(new b.PlaneGeometry(k, V)), I);
      return Q.position.z = tt, B && (Q.rotation.y = Math.PI), Q;
    }, h = hn(l, 256, 512, (k, V, I) => {
      k.fillStyle = "#071018", k.fillRect(0, 0, V, I), kt(k, "02:44", V / 2, 120, 72, "#dfe9ef", na, "center"), kt(k, "沒有服務", V / 2, 180, 24, "#9fb0bb", na, "center"), k.fillStyle = "#2b3b47", k.fillRect(24, 250, V - 48, 90), kt(k, "未接來電 (17)", 40, 280, 24, "#e9d9b0", na), kt(k, "隧道巡檢班", 40, 314, 22, "#c4ced4", na), k.strokeStyle = "rgba(210,225,235,.5)", k.lineWidth = 1.5;
      for (const tt of [[256, 30, 180, 130, 60, 210, 0, 200], [180, 130, 210, 300, 150, 512], [60, 210, 90, 380, 30, 512]]) {
        k.beginPath(), k.moveTo(tt[0], tt[1]);
        for (let B = 2; B < tt.length; B += 2) k.lineTo(tt[B], tt[B + 1]);
        k.stroke();
      }
    });
    this.phoneScreen = Gn(l, h, 0.02, 0.12);
    const m = new Ft().box(0.074, 0.15, 95e-4, lm, {}, 45e-4).box(0.024, 0.03, 4e-3, { color: 723981, rough: 0.2, wear: 0.1 }, { at: [-0.02, 0.052, -6e-3] }, 18e-4).cyl(45e-4, 45e-4, 2e-3, { color: 2239027, rough: 0.05, metal: 0.6, wear: 0 }, { at: [-0.024, 0.058, -85e-4], rot: [Math.PI / 2, 0, 0] }).cyl(32e-4, 32e-4, 2e-3, { color: 16774877, rough: 0.2, emit: 0.4, wear: 0 }, { at: [-0.013, 0.058, -85e-4], rot: [Math.PI / 2, 0, 0] }).box(25e-4, 0.02, 4e-3, lm, { at: [0.0378, 0.03, 0] }, 1e-3), g = new Ft().box(0.068, 0.14, 0.022, { color: 13619918, rough: 0.45, wear: 0.9 }, {}, 9e-3).box(0.013, 4e-3, 6e-3, { color: 1052688, rough: 0.8, wear: 0 }, { at: [-0.014, 0.0695, 0] }, 1e-3);
    for (let k = 0; k < 4; k++) g.sphere(22e-4, { color: k < 1 ? 5880063 : 2106922, rough: 0.3, emit: k < 1 ? 5 : 0, wear: 0 }, { at: [8e-3 + k * 7e-3, 0.05, 0.0106] });
    g.tube([[-0.014, 0.071, 0], [-0.014, 0.1, 4e-3], [0.02, 0.108, 0.01], [0.044, 0.06, 0.012], [0.041, -0.02, 0.01], [0.04, -0.06, 6e-3]], 21e-4, { color: 15000282, rough: 0.6, wear: 0.4 });
    const x = 0.21, y = 0.297, p = hn(l, 720, 1018, (k, V, I) => {
      am(k, V, I, 1), kt(k, "隧道夜間巡檢表", V / 2, 80, 58, "#29231b", na, "center"), kt(k, "巡檢員：＿＿＿＿　班別：大夜", 60, 150, 30, "#3a332a", na), k.strokeStyle = "rgba(50,40,28,.65)", k.lineWidth = 2;
      for (let B = 0; B < 6; B++) k.strokeRect(50, 190 + B * 52, V - 130, 52);
      ["照明", "排水", "抽風", "總控", "通話箱", "防火門"].forEach((B, Q) => {
        kt(k, B, 70, 217 + Q * 52, 28, "#3a332a", na), kt(k, Q < 4 ? "跳脫" : Q === 4 ? "密碼已更換" : "自動上鎖", 260, 217 + Q * 52, 30, "#7c2a1c");
      }), kt(k, "通話箱新密碼四碼：", 64, 566, 40, "#1f2f55"), kt(k, "先看水裡，再看背後。", 64, 626, 50, "#8c1f16"), kt(k, "不要抬頭找，抬頭是看不到的。", 64, 684, 34, "#1f2f55"), kt(k, "復電口訣：", 64, 770, 40, "#1f2f55");
      const tt = T3(i).split("，");
      kt(k, tt.slice(0, 2).join("，") + "，", 64, 826, 48, "#8c1f16"), kt(k, tt.slice(2).join("，") + "。", 64, 888, 48, "#8c1f16");
    }), w = hn(l, 720, 1018, (k, V, I) => {
      am(k, V, I, 4), kt(k, "交接紀錄", V / 2, 110, 60, "#29231b", na, "center"), kt(k, "大夜班　進場　02:44", 80, 230, 44, "#1f2f55"), kt(k, `大夜班　交班　${i.shiftTime}`, 80, 310, 50, "#8c1f16"), kt(k, "閘門認的是離開的時間，", 80, 440, 42, "#1f2f55"), kt(k, "不是進來的時間。", 80, 500, 42, "#1f2f55"), kt(k, "沒有人來接我的班。", 80, 640, 46, "#3b332b"), kt(k, "下一個看見這張紙的人，", 80, 710, 46, "#3b332b"), kt(k, "就換你了。", 80, 780, 54, "#8c1f16");
    }), A = (k) => {
      const V = k.getAttribute("position");
      for (let I = 0; I < V.count; I++) {
        const tt = V.getX(I) / x, B = V.getY(I) / y;
        V.setZ(I, Math.sin((B + 0.5) * Math.PI * 3) * 26e-4 + Math.max(0, tt + B - 0.55) ** 2 * 0.09 - Math.max(0, -tt - B - 0.6) ** 2 * 0.07);
      }
      return k.computeVertexNormals(), l.own(k);
    }, M = (k) => {
      const V = Gn(l, k, 0, 0.92);
      return V.alphaTest = 0.5, V;
    }, E = new b.Mesh(A(new b.PlaneGeometry(x, y, 14, 18)), M(p)), S = new b.PlaneGeometry(x, y, 14, 18);
    A(S);
    const O = S.getIndex();
    for (let k = 0; k < O.count; k += 3) {
      const V = O.getX(k);
      O.setX(k, O.getX(k + 1)), O.setX(k + 1, V);
    }
    const U = S.getAttribute("uv");
    for (let k = 0; k < U.count; k++) U.setX(k, 1 - U.getX(k));
    S.computeVertexNormals();
    const J = new b.Mesh(S, M(w));
    J.position.z = -6e-4;
    const Z = hn(l, 256, 128, (k, V, I) => {
      k.fillStyle = "#d8d2c0", k.fillRect(0, 0, V, I), kt(k, "60A 500V", V / 2, 44, 42, "#8c2418", na, "center"), kt(k, "值班室專用", V / 2, 92, 30, "#2a2a2a", na, "center");
    }), F = new Ft().cyl(0.0125, 0.0125, 0.056, { color: 14604747, rough: 0.35, wear: 0.5 });
    for (const k of [1, -1])
      F.lathe([[0, 0.012], [0.0142, 0.012], [0.0148, 0.01], [0.0148, -8e-3], [0.0125, -0.01]], im, { at: [0, k * 0.032, 0], rot: [k > 0 ? 0 : Math.PI, 0, 0] }), F.box(6e-3, 0.022, 24e-4, im, { at: [0, k * 0.054, 0] }, 1e-3);
    const $ = new b.Mesh(l.own(new b.CylinderGeometry(0.0128, 0.0128, 0.03, 24, 1, !0, -Math.PI / 2, Math.PI)), Gn(l, Z)), Y = (k) => hn(l, 256, 340, (V, I, tt) => {
      V.fillStyle = "#a24b46", V.fillRect(0, 0, I, tt);
      for (let B = 0; B < 900; B++)
        V.fillStyle = B % 2 ? "rgba(230,170,150,.08)" : "rgba(70,14,14,.09)", V.fillRect(B * 73 % I, B * 131 % tt, 14, 2);
      V.strokeStyle = "#c69b52", V.lineWidth = 5, V.strokeRect(14, 14, I - 28, tt - 28), k(V, I, tt);
    }), nt = Y((k, V) => {
      kt(k, "平", V / 2, 130, 92, "#d8b46a", _l, "center"), kt(k, "安", V / 2, 232, 92, "#d8b46a", _l, "center");
    }), ut = Y((k, V) => {
      kt(k, "出門掛著，", V / 2, 92, 38, "#ead9b8", _l, "center"), kt(k, "人才回得來。", V / 2, 146, 38, "#ead9b8", _l, "center"), kt(k, "掛在門邊，", V / 2, 222, 38, "#ead9b8", _l, "center"), kt(k, "替我也開一次門。", V / 2, 274, 30, "#ead9b8", _l, "center");
    }), wt = new b.Mesh(l.own(new Qr(0.052, 0.07, 0.011, 4, 5e-3)), l.own(Ke(new b.MeshStandardMaterial({ color: 10241088, roughness: 0.9 }), l.field))), P = new Ft().torus(0.017, 14e-4, { color: 11879996, rough: 0.8, wear: 0.4 }, { at: [0, 0.054, 0], scale: [0.7, 1.35, 1] }).sphere(45e-4, { color: 13212236, rough: 0.4, metal: 0.4, wear: 0.4 }, { at: [0, 0.0365, 0] }).sphere(4e-3, { color: 11879996, rough: 0.8, wear: 0.4 }, { at: [0, -0.038, 0] });
    for (let k = 0; k < 9; k++) P.cyl(7e-4, 9e-4, 0.034, { color: 11879996, rough: 0.9, wear: 0.4 }, { at: [Math.sin(k * 2.4) * 3e-3, -0.057, Math.cos(k * 2.4) * 3e-3], rot: [Math.cos(k) * 0.09, 0, Math.sin(k) * 0.09] }, 5);
    this.mesh = {
      phone: o(c(m), f(0.066, 0.138, this.phoneScreen, 49e-4)),
      powerbank: o(c(g)),
      sheet: o(E, J),
      fuse: o(c(F), $),
      amulet: o(wt, c(P), f(0.046, 0.063, Gn(l, nt, 0, 0.9), 57e-4), f(0.046, 0.063, Gn(l, ut, 0, 0.9), -57e-4, !0))
    };
  }
  setPhonePower(l) {
    this.phoneScreen.emissive.setScalar(l ? 1.1 : 0.02);
  }
}
function Cr({ label: r, value: l, options: i, onPick: o }) {
  return /* @__PURE__ */ z.jsx("div", { className: "xh-seg", role: "group", "aria-label": r, children: i.map(([c, f]) => /* @__PURE__ */ z.jsx("button", { type: "button", "aria-pressed": c === l, onClick: () => o(c), children: f }, c)) });
}
function Bm() {
  const r = He(), { settings: l, screen: i } = Ie(), o = (c) => r.setSettings(c);
  return /* @__PURE__ */ z.jsxs("div", { className: "xh-set", children: [
    /* @__PURE__ */ z.jsxs("div", { children: [
      /* @__PURE__ */ z.jsxs("span", { children: [
        "驚嚇強度",
        /* @__PURE__ */ z.jsx("small", { children: "溫和模式不會突然貼近，也沒有驚嚇音效與畫面震動" })
      ] }),
      /* @__PURE__ */ z.jsx(Cr, { label: "驚嚇強度", value: l.scare, options: [["standard", "標準"], ["gentle", "溫和"]], onPick: (c) => o({ scare: c }) })
    ] }),
    /* @__PURE__ */ z.jsxs("div", { children: [
      /* @__PURE__ */ z.jsx("span", { children: "聲音" }),
      /* @__PURE__ */ z.jsx(Cr, { label: "聲音", value: l.muted ? "off" : "on", options: [["on", "開啟"], ["off", "靜音"]], onPick: (c) => o({ muted: c === "off" }) })
    ] }),
    /* @__PURE__ */ z.jsxs("div", { children: [
      /* @__PURE__ */ z.jsx("span", { children: "視角靈敏度" }),
      /* @__PURE__ */ z.jsx(Cr, { label: "視角靈敏度", value: String(l.sensitivity), options: [["0.6", "低"], ["1", "中"], ["1.5", "高"]], onPick: (c) => o({ sensitivity: Number(c) }) })
    ] }),
    /* @__PURE__ */ z.jsxs("div", { children: [
      /* @__PURE__ */ z.jsxs("span", { children: [
        "畫質",
        i === "play" && /* @__PURE__ */ z.jsx("small", { children: "下次開局時套用" })
      ] }),
      /* @__PURE__ */ z.jsx(
        Cr,
        {
          label: "畫質",
          value: l.quality,
          options: [["low", "流暢"], ["mid", "標準"], ["high", "精緻"]],
          onPick: (c) => {
            c !== l.quality && (o({ quality: c }), i === "title" && r.load());
          }
        }
      )
    ] })
  ] });
}
function _3(r, l) {
  return r === "phone" && l ? "亮起來了。時間停在 02:44，有 17 通未接來電，都是「隧道巡檢班」。" : qr[r].note;
}
function D3() {
  const r = He(), { state: l, selected: i, touch: o } = Ie(), c = i === "phone" ? "powerbank" : i === "powerbank" ? "phone" : null, f = c && l.items.includes("powerbank") && l.items.includes("phone") && l.phase === "breakdown";
  return /* @__PURE__ */ z.jsxs(sl, { className: "xh-side left bag", label: "道具", children: [
    /* @__PURE__ */ z.jsx(Bl, { title: "道具", onClose: () => r.close() }),
    /* @__PURE__ */ z.jsx("div", { className: "xh-items", children: l.items.map((h) => /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-item", "aria-pressed": h === i, onClick: () => r.select(h), children: qr[h].name }, h)) }),
    i && /* @__PURE__ */ z.jsxs(z.Fragment, { children: [
      /* @__PURE__ */ z.jsx("p", { className: "xh-dimtext", children: _3(i, l.phoneOn) }),
      /* @__PURE__ */ z.jsxs("div", { className: "xh-row", children: [
        f && /* @__PURE__ */ z.jsxs("button", { type: "button", className: "xh-main", onClick: () => r.combine("phone", "powerbank"), children: [
          "與",
          qr[c].name,
          "組合"
        ] }),
        /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-sub", onClick: () => r.flipItem(), children: "翻到背面" })
      ] }),
      /* @__PURE__ */ z.jsx("p", { className: "xh-note", children: o ? "在畫面上拖曳可以旋轉道具" : "拖曳旋轉道具，滾輪縮放" })
    ] }),
    !l.items.length && /* @__PURE__ */ z.jsx("p", { className: "xh-dimtext", children: "身上沒有東西了。" })
  ] });
}
function k3() {
  const r = He(), { dial: l, dialBad: i, state: o } = Ie();
  return Ln.useEffect(() => {
    const c = (f) => {
      /^[0-9]$/.test(f.key) ? r.dialKey(f.key) : f.key === "Backspace" && r.dialKey("back");
    };
    return window.addEventListener("keydown", c), () => window.removeEventListener("keydown", c);
  }, [r]), /* @__PURE__ */ z.jsxs(sl, { className: "xh-side", label: "緊急通話箱", children: [
    /* @__PURE__ */ z.jsx(Bl, { title: "緊急通話箱", onClose: () => r.close() }),
    /* @__PURE__ */ z.jsx("p", { className: "xh-dimtext", children: o.codeSolved ? "接通了。" : "請輸入四位密碼。" }),
    /* @__PURE__ */ z.jsx("div", { className: `xh-dial${i ? " bad" : ""}`, "aria-live": "polite", "aria-label": `已輸入 ${l || "空白"}`, children: [0, 1, 2, 3].map((c) => /* @__PURE__ */ z.jsx("span", { children: l[c] ?? "" }, c)) }, i),
    /* @__PURE__ */ z.jsxs("div", { className: "xh-pad", children: [
      ["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((c) => /* @__PURE__ */ z.jsx("button", { type: "button", onClick: () => r.dialKey(c), children: c }, c)),
      /* @__PURE__ */ z.jsx("button", { type: "button", onClick: () => r.dialKey("back"), style: { fontSize: 15 }, children: "刪除" }),
      /* @__PURE__ */ z.jsx("button", { type: "button", onClick: () => r.dialKey("0"), children: "0" })
    ] }),
    /* @__PURE__ */ z.jsxs("dl", { className: "xh-memo", children: [
      /* @__PURE__ */ z.jsx("dt", { children: "水裡" }),
      /* @__PURE__ */ z.jsx("dd", { children: o.seen.puddle ? r.clues.puddleDigits : "尚未看見" }),
      /* @__PURE__ */ z.jsx("dt", { children: "背後" }),
      /* @__PURE__ */ z.jsx("dd", { children: o.seen.mirror ? r.clues.mirrorDigits : "尚未看見" })
    ] })
  ] });
}
const B3 = ["light", "fan", "drain", "gate"];
function j3() {
  const r = He(), { breakers: l, state: i } = Ie();
  return /* @__PURE__ */ z.jsxs(sl, { className: "xh-side", label: "配電箱", children: [
    /* @__PURE__ */ z.jsx(Bl, { title: "配電箱", onClose: () => r.close() }),
    /* @__PURE__ */ z.jsx("p", { className: "xh-dimtext", children: i.powerOn ? "全部復電。" : "四個迴路都跳脫了。次序錯誤會再次跳電。" }),
    /* @__PURE__ */ z.jsx("div", { className: "xh-breakers", children: B3.map((o) => /* @__PURE__ */ z.jsxs("button", { type: "button", className: `xh-breaker ${o}`, "data-on": l.includes(o), "aria-pressed": l.includes(o), onClick: () => r.flipBreaker(o), children: [
      /* @__PURE__ */ z.jsx("u", {}),
      /* @__PURE__ */ z.jsx("i", {}),
      r.breakerName(o)
    ] }, o)) }),
    !i.powerOn && i.items.includes("sheet") && /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-sub", onClick: () => r.openBag("sheet"), children: "再看一次巡檢表" })
  ] });
}
const om = [2, 9, 5, 9];
function U3() {
  const r = He(), { state: l, time: i } = Ie(), o = [i[0], i[1], i[3], i[4]].map(Number), c = (f, h) => {
    const m = [...o];
    m[f] = (m[f] + h + om[f] + 1) % (om[f] + 1), m[0] === 2 && m[1] > 3 && (m[1] = f === 1 && h < 0 ? 3 : 0), r.setTime(`${m[0]}${m[1]}:${m[2]}${m[3]}`);
  };
  return /* @__PURE__ */ z.jsxs(sl, { className: "xh-side left", label: "閘門總控台", children: [
    /* @__PURE__ */ z.jsx(Bl, { title: "閘門總控台", onClose: () => r.close() }),
    /* @__PURE__ */ z.jsx("p", { className: "xh-dimtext", children: "輸入離開的時間。" }),
    /* @__PURE__ */ z.jsx("div", { className: "xh-wheel", children: o.map((f, h) => /* @__PURE__ */ z.jsxs("div", { style: h === 2 ? { marginLeft: 14 } : void 0, children: [
      /* @__PURE__ */ z.jsx("button", { type: "button", "aria-label": `第 ${h + 1} 位加一`, onClick: () => c(h, 1), children: "▲" }),
      /* @__PURE__ */ z.jsx("b", { children: f }),
      /* @__PURE__ */ z.jsx("button", { type: "button", "aria-label": `第 ${h + 1} 位減一`, onClick: () => c(h, -1), children: "▼" })
    ] }, h)) }),
    /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-main", onClick: () => r.confirmTime(), children: "開啟閘門" }),
    l.items.includes("amulet") && /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-sub", onClick: () => r.hangAmulet(), children: "把平安符掛在門邊的鉤子上" }),
    /* @__PURE__ */ z.jsx("p", { className: "xh-note", children: l.amuletHung ? "平安符輕輕晃著，像有風。" : "控制台旁有一個空的黃銅鉤子。" }),
    l.items.includes("sheet") && /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-sub", onClick: () => r.openBag("sheet"), children: "再看一次巡檢表" })
  ] });
}
const G3 = ["一", "二", "三"];
function q3() {
  const r = He(), { objective: l, hintTier: i } = Ie();
  return /* @__PURE__ */ z.jsx("div", { className: "xh-veil", children: /* @__PURE__ */ z.jsxs(sl, { className: "xh-card", label: "提示", children: [
    /* @__PURE__ */ z.jsx(Bl, { title: l.title, onClose: () => r.close() }),
    /* @__PURE__ */ z.jsx("ul", { className: "xh-hints", children: l.hints.slice(0, i).map((o, c) => /* @__PURE__ */ z.jsxs("li", { children: [
      /* @__PURE__ */ z.jsx("span", { children: G3[c] }),
      /* @__PURE__ */ z.jsx("p", { children: o })
    ] }, c)) }),
    i < 3 ? /* @__PURE__ */ z.jsxs("button", { type: "button", className: "xh-sub", onClick: () => r.nextHint(), children: [
      i === 0 ? "看第一段提示" : i === 1 ? "再明確一點" : "直接告訴我做法",
      "（扣 ",
      (i + 1) * 80,
      " 分）"
    ] }) : /* @__PURE__ */ z.jsx("p", { className: "xh-note", children: "這個目標的提示都看過了。" })
  ] }) });
}
function H3() {
  const r = He();
  return /* @__PURE__ */ z.jsx("div", { className: "xh-veil aside", children: /* @__PURE__ */ z.jsxs(sl, { className: "xh-paper", label: "夜間巡檢須知", children: [
    /* @__PURE__ */ z.jsx("h3", { children: "夜間巡檢須知" }),
    /* @__PURE__ */ z.jsx("p", { children: "一、燈亮時，勿越地面黃線。燈滅再走。" }),
    /* @__PURE__ */ z.jsx("p", { children: "二、燈號兩短，箭頭可信。" }),
    /* @__PURE__ */ z.jsx("p", { children: "三、燈號三長，箭頭說謊，請往反方向。" }),
    /* @__PURE__ */ z.jsx("p", { children: "四、連續三次無誤，即可離開本段。" }),
    /* @__PURE__ */ z.jsx("p", { style: { color: "#7d1f16" }, children: "五、看見自己的車，不要停留。" }),
    /* @__PURE__ */ z.jsx("button", { type: "button", onClick: () => r.close(), children: "記住了" })
  ] }) });
}
function jm() {
  const { touch: r } = Ie();
  if (r) return /* @__PURE__ */ z.jsx("p", { className: "xh-note", children: "左下角滑動移動，右半邊滑動轉視角。靠近物件時會出現「互動」。" });
  const l = [["W A S D", "移動、騎乘"], ["滑鼠", "點一下畫面後轉動視角"], ["Shift", "快走"], ["E", "互動"], ["F", "手機燈"], ["V", "第一／第三人稱"], ["Tab", "道具"], ["H", "提示"], ["M", "靜音"], ["Esc", "選單、返回"]];
  return /* @__PURE__ */ z.jsx("div", { className: "xh-keys", children: l.map(([i, o]) => /* @__PURE__ */ z.jsxs("div", { style: { display: "contents" }, children: [
    /* @__PURE__ */ z.jsx("kbd", { children: i }),
    /* @__PURE__ */ z.jsx("span", { children: o })
  ] }, i)) });
}
function L3() {
  const r = He(), [l, i] = Ln.useState(!1);
  return /* @__PURE__ */ z.jsx("div", { className: "xh-veil", children: /* @__PURE__ */ z.jsxs(sl, { className: "xh-card", label: "選單", children: [
    /* @__PURE__ */ z.jsx(Bl, { title: "暫停", onClose: () => r.close() }),
    /* @__PURE__ */ z.jsx(Bm, {}),
    /* @__PURE__ */ z.jsx(jm, {}),
    /* @__PURE__ */ z.jsxs("div", { className: "xh-row", children: [
      /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-main", onClick: () => r.close(), children: "繼續" }),
      /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-sub", onClick: () => l ? void r.load() : i(!0), children: l ? "確定放棄這一局？" : "重新開始" })
    ] })
  ] }) });
}
function Y3() {
  const { overlay: r } = Ie();
  switch (r) {
    case "bag":
      return /* @__PURE__ */ z.jsx(D3, {});
    case "keypad":
      return /* @__PURE__ */ z.jsx(k3, {});
    case "panel":
      return /* @__PURE__ */ z.jsx(j3, {});
    case "console":
      return /* @__PURE__ */ z.jsx(U3, {});
    case "hint":
      return /* @__PURE__ */ z.jsx(q3, {});
    case "notice":
      return /* @__PURE__ */ z.jsx(H3, {});
    case "menu":
      return /* @__PURE__ */ z.jsx(L3, {});
    default:
      return null;
  }
}
const V3 = `
.xh{--ink:#ece4d4;--dim:#a79c89;--amber:#f0a24a;--green:#6fd39b;--red:#e2614b;--line:rgba(236,228,212,.16);--panel:rgba(12,10,8,.86);
position:absolute;inset:0;overflow:hidden;background:#050403;color:var(--ink);font:400 15px/1.6 "Microsoft JhengHei","PingFang TC","Noto Sans TC",system-ui,sans-serif;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;text-align:left}
.xh *{box-sizing:border-box}
.xh button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;border-radius:3px;touch-action:manipulation}
.xh button:focus-visible{outline:2px solid var(--amber);outline-offset:3px}
.xh h1,.xh h2,.xh h3,.xh p,.xh ul,.xh dl,.xh dd{margin:0;padding:0}
.xh ul{list-style:none}
.xh-stage{position:absolute;inset:0;outline:none;touch-action:none;cursor:default}
.xh-canvas{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;display:block!important;border:0!important;border-radius:0!important;box-shadow:none!important;margin:0!important;background:#050403!important}
.xh-ui{position:absolute;inset:0;pointer-events:none}
.xh-ui button,.xh-hit{pointer-events:auto}
.xh-serif{font-family:"Noto Serif TC","Songti TC","PMingLiU","MingLiU",serif}
.xh-center{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:14px;padding:24px;text-align:center;background:#050403}
.xh-load{width:min(300px,70%)}
.xh-load i{display:block;height:2px;background:var(--line);margin-top:14px;overflow:hidden}
.xh-load i::after{content:"";display:block;height:100%;width:100%;background:var(--amber);transform:scaleX(var(--p));transform-origin:0 0;transition:transform .25s}
.xh-load span{color:var(--dim);font-size:13px}

.xh-title{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:26px;padding:0 clamp(24px,7cqw,110px);background:linear-gradient(90deg,rgba(5,4,3,.82),rgba(5,4,3,.42) 44%,rgba(5,4,3,0) 70%)}
.xh-title h1{font-size:clamp(44px,6.5cqw,92px);line-height:1.08;font-weight:700;letter-spacing:.06em;text-shadow:0 2px 30px rgba(0,0,0,.7)}
.xh-title h2{font-size:clamp(17px,2cqw,24px);font-weight:400;letter-spacing:.42em;color:var(--amber);margin-top:10px}
.xh-title p{max-width:25em;color:#cfc5b3}
.xh-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.xh .xh-main{background:var(--amber);color:#1a0f04;font-weight:700;padding:13px 30px;font-size:17px;letter-spacing:.08em;transition:background .15s}
.xh .xh-main:hover{background:#ffb966}
.xh .xh-sub{border:1px solid var(--line);padding:12px 20px;background:rgba(12,10,8,.5)}
.xh .xh-sub:hover{border-color:var(--amber);color:var(--amber)}
.xh button:disabled{opacity:.4;cursor:default}
.xh-note{font-size:13px;color:var(--dim)}

.xh-top{position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-between;gap:16px;padding:max(18px,env(safe-area-inset-top)) 22px 0;align-items:flex-start}
.xh-goal{max-width:min(420px,58cqw);text-shadow:0 1px 6px #000,0 0 2px #000}
.xh-goal small{display:block;font-size:12px;color:var(--amber);letter-spacing:.1em}
.xh-goal b{font-weight:600;font-size:16px;line-height:1.45;display:block}
.xh-tools{display:flex;gap:6px}
.xh .xh-icon{width:44px;height:44px;display:grid;place-items:center;background:rgba(12,10,8,.55);border:1px solid transparent;position:relative}
.xh .xh-icon:hover{border-color:var(--line)}
.xh .xh-icon[aria-pressed=true]{color:var(--amber)}
.xh-icon svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.xh-icon kbd{position:absolute;right:4px;bottom:1px;font:600 9px/1.4 system-ui,sans-serif;color:var(--dim)}
.xh-tension{position:absolute;left:22px;bottom:22px;width:168px;font-size:12px;color:var(--dim);text-shadow:0 1px 4px #000}
.xh-tension i{display:block;height:3px;margin-top:5px;background:rgba(236,228,212,.18)}
.xh-tension i::after{content:"";display:block;height:100%;background:var(--c);width:100%;transform:scaleX(var(--p));transform-origin:0 0;transition:transform .3s}
.xh-dot{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:rgba(236,228,212,.55);box-shadow:0 0 3px #000}
.xh-prompt{position:absolute;left:50%;top:calc(50% + 46px);transform:translateX(-50%);display:flex;align-items:center;gap:10px;white-space:nowrap;background:var(--panel);padding:8px 16px 8px 9px}
.xh-prompt.low,.xh.touch .xh-prompt.low{top:auto;bottom:96px}
.xh.touch .xh-prompt.low{bottom:236px}
.xh-prompt kbd,.xh-keys kbd{font:700 13px/1 system-ui,sans-serif;border:1px solid var(--amber);color:var(--amber);border-radius:3px;padding:5px 8px;display:inline-block}
.xh-caption{position:absolute;left:50%;bottom:66px;transform:translateX(-50%);width:min(680px,86cqw);text-align:center;font-size:19px;line-height:1.7;text-shadow:0 0 3px #000,0 1px 10px #000,0 0 18px #000;animation:xh-in .5s}
.xh-toast{position:absolute;left:50%;top:86px;transform:translateX(-50%);background:var(--panel);border-left:2px solid var(--amber);padding:9px 18px;max-width:88cqw;animation:xh-in .25s}
@keyframes xh-in{from{opacity:0}to{opacity:1}}
@keyframes xh-no{25%{transform:translateX(-7px)}75%{transform:translateX(7px)}}

.xh-veil{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(5,4,3,.6);pointer-events:auto;animation:xh-in .2s}
.xh-side{position:absolute;top:0;bottom:0;right:0;width:min(400px,100%);background:var(--panel);padding:26px 26px max(26px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:18px;overflow:auto;pointer-events:auto;animation:xh-in .2s}
.xh-side.left{right:auto;left:0}
.xh-card{background:rgba(14,11,9,.95);width:min(520px,100%);max-height:100%;overflow:auto;padding:28px;display:flex;flex-direction:column;gap:18px;position:relative}
.xh-head{display:flex;justify-content:space-between;align-items:center;gap:12px}
.xh-head h3{font-size:20px;font-weight:700;line-height:1.4}
.xh-dimtext{color:#cfc5b3}
.xh-items{display:flex;flex-direction:column;gap:6px}
.xh .xh-item{display:flex;justify-content:space-between;text-align:left;padding:11px 14px;border:1px solid var(--line)}
.xh .xh-item[aria-pressed=true]{border-color:var(--amber);color:var(--amber)}
.xh-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.xh .xh-pad button{height:54px;font-size:22px;font-weight:600;background:rgba(236,228,212,.08)}
.xh .xh-pad button:hover{background:rgba(236,228,212,.16)}
.xh .xh-pad button:active{background:var(--amber);color:#1a0f04}
.xh-dial{display:flex;gap:10px;justify-content:center;font:700 38px/1 Consolas,Menlo,monospace;color:#ffb056}
.xh-dial span{width:48px;height:62px;display:grid;place-items:center;background:#0d0703;border:1px solid rgba(240,162,74,.3)}
.xh-dial.bad{animation:xh-no .16s 3}
.xh-memo{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;font-size:14px;color:var(--dim);border-top:1px solid var(--line);padding-top:14px}
.xh-memo dd{color:var(--ink);letter-spacing:.16em;font-weight:600}
.xh-breakers{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.xh .xh-breaker{display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px 4px;background:rgba(236,228,212,.06);border:1px solid var(--line)}
.xh-breaker i{width:26px;height:58px;background:#0a0807;border-radius:3px;position:relative;display:block}
.xh-breaker i::after{content:"";position:absolute;left:3px;right:3px;height:24px;border-radius:2px;background:#d9d3c4;top:31px;transition:top .1s}
.xh-breaker.gate i::after{background:var(--red)}
.xh-breaker[data-on=true] i::after{top:3px}
.xh-breaker u{width:9px;height:9px;border-radius:50%;background:#6b1d14;display:block}
.xh-breaker[data-on=true] u{background:var(--green)}
.xh-wheel{display:flex;gap:8px;justify-content:center;align-items:center;font:700 40px/1 Consolas,Menlo,monospace;color:#ffb056}
.xh-wheel>div{display:flex;flex-direction:column;align-items:center;gap:4px}
.xh .xh-wheel button{width:54px;height:40px;font-size:16px;color:var(--ink);background:rgba(236,228,212,.08)}
.xh-wheel b{width:54px;height:62px;display:grid;place-items:center;background:#0d0703;border:1px solid rgba(240,162,74,.3)}
.xh-hints li{padding:13px 0;border-top:1px solid var(--line);display:flex;gap:14px}
.xh-hints li span{color:var(--amber);font-weight:700;flex:none}
.xh-veil.aside{justify-content:flex-end;padding-right:max(4%,20px);background:none}
.xh-paper{background:#d9d3bd;color:#2b2620;width:min(420px,100%);max-height:100%;overflow:auto;padding:28px;display:flex;flex-direction:column;gap:13px;font-size:17px}
.xh-paper h3{color:#8c2418;font-size:24px;text-align:center;border-bottom:3px solid #6b2018;padding-bottom:10px}
.xh .xh-paper button{align-self:center;background:#6b2018;color:#f3eada;padding:10px 26px}
.xh-set{display:flex;flex-direction:column;gap:14px}
.xh-set>div{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:44px}
.xh-set small{display:block;color:var(--dim);font-size:12.5px;line-height:1.5}
.xh-seg{display:flex;border:1px solid var(--line);flex:none}
.xh .xh-seg button{padding:9px 14px;border-radius:0;font-size:14px}
.xh .xh-seg button[aria-pressed=true]{background:var(--amber);color:#1a0f04;font-weight:700}
.xh-keys{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;align-items:center;font-size:14px;color:#cfc5b3}
.xh-end{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;overflow:auto;pointer-events:auto;background:#070504}
.xh-end>div{width:min(560px,100%);margin:auto;display:flex;flex-direction:column;gap:22px}
.xh-end h1{font-size:clamp(46px,9cqw,76px);line-height:1.1;font-weight:700;letter-spacing:.08em}
.xh-end h2{font-weight:400;font-size:17px;color:var(--amber);letter-spacing:.24em}
.xh-score{display:flex;flex-direction:column;font-size:15px}
.xh-score li{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(236,228,212,.08);font-variant-numeric:tabular-nums}
.xh-score li.sum{font-size:24px;font-weight:700;border:0;padding-top:12px}
.xh-new{color:var(--green);font-size:14px;font-weight:600;margin-left:10px}

.xh-stick{position:absolute;left:0;bottom:0;width:46%;height:46%;pointer-events:auto;touch-action:none}
.xh-stick i{position:absolute;width:116px;height:116px;margin:-58px;border-radius:50%;border:1px solid rgba(236,228,212,.28);background:rgba(12,10,8,.26)}
.xh-stick i::after{content:"";position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px;border-radius:50%;background:rgba(236,228,212,.34);transform:translate(var(--x),var(--y))}
.xh-pads{position:absolute;right:16px;bottom:max(22px,env(safe-area-inset-bottom));display:grid;grid-template-columns:62px 74px;gap:10px;align-items:end;justify-items:end}
.xh .xh-pads button{width:62px;height:62px;border-radius:50%;background:rgba(12,10,8,.6);border:1px solid rgba(236,228,212,.26);font-size:14px;font-weight:600;touch-action:none}
.xh .xh-pads .big{width:74px;height:74px;font-size:16px}
.xh .xh-pads .hot{background:var(--amber);color:#1a0f04;border-color:var(--amber)}
.xh .xh-pads button:active,.xh .xh-pads [aria-pressed=true]{border-color:var(--amber);color:var(--amber)}
.xh .xh-pads .hot:active{color:#1a0f04}
.xh.touch .xh-icon kbd{display:none}
.xh.touch .xh-tension{left:18px;bottom:auto;top:92px;width:120px}
.xh.touch .xh-caption{bottom:232px;font-size:17px}
.xh.touch .xh-prompt{top:calc(50% + 34px);padding:10px 16px}
@container (max-width:640px){
.xh-side,.xh-side.left{top:auto;left:0;right:0;width:100%;max-height:62%;padding:20px 20px max(20px,env(safe-area-inset-bottom));gap:14px}
.xh-side.bag{max-height:46%}
.xh .xh-pad button{height:46px}
.xh-dial span{height:50px}
.xh-top{padding-left:16px;padding-right:12px}
.xh-tools{gap:2px}
.xh .xh-icon{width:40px;height:40px}
.xh-goal{max-width:44cqw}
.xh-goal b{font-size:14px}
.xh-title{justify-content:flex-end;padding-bottom:max(36px,env(safe-area-inset-bottom));background:linear-gradient(0deg,rgba(5,4,3,.94),rgba(5,4,3,.5) 52%,rgba(5,4,3,0) 82%);gap:18px}
.xh-title h2{letter-spacing:.3em}
.xh-card{padding:20px}
.xh-toast{top:128px;width:max-content}
.xh-set>div{flex-wrap:wrap}
}
@container (max-height:520px){
.xh-title{gap:12px}.xh-title h1{font-size:44px}.xh-title p{display:none}
.xh.touch .xh-caption{bottom:20px}.xh-side{gap:12px;padding:16px 20px}.xh .xh-pad button{height:40px}
}
.xh{container-type:size}
@media (prefers-reduced-motion:reduce){.xh *{animation:none!important}}
`, Jc = "　";
function X3() {
  const { loading: r } = Ie();
  return /* @__PURE__ */ z.jsx("div", { className: "xh-center", children: /* @__PURE__ */ z.jsxs("div", { className: "xh-load", style: { "--p": r.p }, role: "progressbar", "aria-valuenow": Math.round(r.p * 100), "aria-label": "載入進度", children: [
    /* @__PURE__ */ z.jsx("div", { className: "xh-serif", style: { fontSize: 26, letterSpacing: ".2em" }, children: "辛亥隧道" }),
    /* @__PURE__ */ z.jsx("i", {}),
    /* @__PURE__ */ z.jsx("span", { children: r.label })
  ] }) });
}
function Z3() {
  const r = He(), { best: l } = Ie(), [i, o] = Ln.useState(!1);
  return /* @__PURE__ */ z.jsxs(z.Fragment, { children: [
    /* @__PURE__ */ z.jsxs("div", { className: "xh-title", children: [
      /* @__PURE__ */ z.jsxs("div", { children: [
        /* @__PURE__ */ z.jsx("h1", { className: "xh-serif", children: "辛亥隧道" }),
        /* @__PURE__ */ z.jsx("h2", { children: "無盡的出口" })
      ] }),
      /* @__PURE__ */ z.jsx("p", { children: "凌晨兩點多，你騎車進了隧道。八百公尺的路，卻一直沒有看見出口。" }),
      /* @__PURE__ */ z.jsxs("div", { className: "xh-row", children: [
        /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-main", onClick: () => r.begin(), children: "騎進隧道" }),
        /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-sub", onClick: () => o(!0), children: "設定與操作" })
      ] }),
      /* @__PURE__ */ z.jsxs("p", { className: "xh-note", children: [
        l > 0 && /* @__PURE__ */ z.jsxs(z.Fragment, { children: [
          "最高分 ",
          l.toLocaleString(),
          Jc
        ] }),
        "建議戴耳機。內容有黑暗、閃爍燈光與突然的聲音。"
      ] })
    ] }),
    i && /* @__PURE__ */ z.jsx("div", { className: "xh-veil", children: /* @__PURE__ */ z.jsxs(sl, { className: "xh-card", label: "設定與操作", children: [
      /* @__PURE__ */ z.jsx(Bl, { title: "設定與操作", onClose: () => o(!1) }),
      /* @__PURE__ */ z.jsx(Bm, {}),
      /* @__PURE__ */ z.jsx(jm, {})
    ] }) })
  ] });
}
function Q3() {
  const r = He(), { result: l, best: i } = Ie();
  if (!l) return null;
  const o = of[l.ending];
  return /* @__PURE__ */ z.jsx("div", { className: "xh-end", children: /* @__PURE__ */ z.jsxs("div", { children: [
    /* @__PURE__ */ z.jsxs("div", { children: [
      /* @__PURE__ */ z.jsx("h2", { children: o.subtitle }),
      /* @__PURE__ */ z.jsx("h1", { className: "xh-serif", children: o.title })
    ] }),
    /* @__PURE__ */ z.jsx("div", { className: "xh-dimtext", children: o.story.map((c) => /* @__PURE__ */ z.jsx("p", { children: c }, c)) }),
    /* @__PURE__ */ z.jsxs("ul", { className: "xh-score", children: [
      l.lines.map((c) => /* @__PURE__ */ z.jsxs("li", { children: [
        /* @__PURE__ */ z.jsx("span", { children: c.label }),
        /* @__PURE__ */ z.jsx("span", { children: c.value.toLocaleString() })
      ] }, c.label)),
      /* @__PURE__ */ z.jsxs("li", { className: "sum", children: [
        /* @__PURE__ */ z.jsxs("span", { children: [
          "總分",
          l.newBest && /* @__PURE__ */ z.jsx("span", { className: "xh-new", children: "新紀錄" })
        ] }),
        /* @__PURE__ */ z.jsx("span", { children: l.total.toLocaleString() })
      ] })
    ] }),
    /* @__PURE__ */ z.jsxs("p", { className: "xh-note", children: [
      "用時 ",
      _m(l.seconds),
      Jc,
      "最高分 ",
      i.toLocaleString(),
      Jc,
      "共有三種結局"
    ] }),
    /* @__PURE__ */ z.jsx("div", { className: "xh-row", children: r.settle ? /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-main", onClick: r.settle, children: "看排行榜" }) : /* @__PURE__ */ z.jsxs(z.Fragment, { children: [
      /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-main", onClick: () => void r.load(!0), children: "再走一次" }),
      /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-sub", onClick: () => void r.load(), children: "回到標題" })
    ] }) })
  ] }) });
}
function K3() {
  const r = He(), { screen: l, picture: i, caption: o, toast: c, overlay: f } = Ie(), h = i !== "ok" && l !== "ended" && l !== "loading";
  return /* @__PURE__ */ z.jsxs("div", { className: "xh-ui", children: [
    l === "loading" && /* @__PURE__ */ z.jsx(X3, {}),
    l === "title" && /* @__PURE__ */ z.jsx(Z3, {}),
    l === "play" && /* @__PURE__ */ z.jsx(x3, {}),
    (l === "play" || l === "cinema") && o && f !== "notice" && f !== "menu" && f !== "bag" && /* @__PURE__ */ z.jsx("p", { className: "xh-caption xh-serif", "aria-live": "polite", children: o }, o),
    l === "play" && /* @__PURE__ */ z.jsx(Y3, {}),
    l === "play" && c && f !== "menu" && /* @__PURE__ */ z.jsx("div", { className: "xh-toast", role: "status", children: c.text }, c.id),
    l === "cinema" && /* @__PURE__ */ z.jsx("div", { className: "xh-top", style: { justifyContent: "flex-end" }, children: /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-sub", onClick: () => r.skip(), children: "略過" }) }),
    l === "ended" && /* @__PURE__ */ z.jsx(Q3, {}),
    h && i === "waiting" && /* @__PURE__ */ z.jsxs("div", { className: "xh-center xh-hit", role: "status", children: [
      /* @__PURE__ */ z.jsx("p", { children: "畫面恢復中…" }),
      /* @__PURE__ */ z.jsx("p", { className: "xh-note", children: "進度還在，恢復後會接著剛才的地方。" })
    ] }),
    (l === "failed" || h && i === "dead") && /* @__PURE__ */ z.jsxs("div", { className: "xh-center xh-hit", children: [
      /* @__PURE__ */ z.jsx("p", { children: "3D 畫面無法啟動。請確認瀏覽器已開啟硬體加速（WebGL 2），再試一次。" }),
      /* @__PURE__ */ z.jsx("button", { type: "button", className: "xh-main", onClick: () => void r.load(), children: "重新載入" })
    ] })
  ] });
}
function J3({ game: r }) {
  return /* @__PURE__ */ z.jsxs(Dm.Provider, { value: r, children: [
    /* @__PURE__ */ z.jsx("style", { children: V3 }),
    /* @__PURE__ */ z.jsx(K3, {})
  ] });
}
function Fe(r, l, i, o, c, f = 0.5) {
  const h = new Float32Array(r * r);
  let m = 1, g = 0;
  for (let x = 0; x < o; x++) {
    const y = Math.min(r, l << x), p = Math.min(r, i << x), w = jl(c + x * 101), A = new Float32Array(y * p);
    for (let O = 0; O < A.length; O++) A[O] = w();
    const M = new Int32Array(r), E = new Int32Array(r), S = new Float32Array(r);
    for (let O = 0; O < r; O++) {
      const U = O / r * y, J = Math.floor(U), Z = U - J;
      M[O] = J % y, E[O] = (J + 1) % y, S[O] = Z * Z * (3 - 2 * Z);
    }
    for (let O = 0; O < r; O++) {
      const U = O / r * p, J = Math.floor(U), Z = U - J, F = Z * Z * (3 - 2 * Z), $ = J % p * y, Y = (J + 1) % p * y, nt = O * r;
      for (let ut = 0; ut < r; ut++) {
        const wt = A[$ + M[ut]], P = A[$ + E[ut]], k = A[Y + M[ut]], V = A[Y + E[ut]], I = wt + (P - wt) * S[ut], tt = k + (V - k) * S[ut];
        h[nt + ut] += (I + (tt - I) * F) * m;
      }
    }
    g += m, m *= f;
  }
  for (let x = 0; x < h.length; x++) h[x] /= g;
  return h;
}
const ne = (r) => r < 0 ? 0 : r > 1 ? 1 : r, Jt = (r, l, i) => {
  const o = ne((i - r) / (l - r));
  return o * o * (3 - 2 * o);
}, _t = (r, l, i) => r + (l - r) * i, $t = (r, l, i, o) => _t(r, l, 1 - Math.exp(-i * o));
function sm(r, l) {
  switch (r.phase) {
    case "ride":
      return {
        id: "ride",
        title: "騎出隧道",
        hints: ["順著車道往前騎就好。", "別一直盯著後照鏡。", "按住油門，保持在右側車道，直到車子自己停下來。"]
      };
    case "breakdown":
      return r.seatOpen ? {
        id: "combine",
        title: "讓舊手機恢復電力",
        hints: ["手機沒電了，手邊有東西能幫它充電。", "打開道具欄，兩樣東西可以接在一起。", "開啟道具欄，選「舊手機」，再按「與行動電源組合」。"]
      } : {
        id: "seat",
        title: "檢查拋錨的機車",
        hints: ["車子發不動，但車上還有東西。", "台灣的機車，座墊底下可以放東西。", "走到機車座墊旁，按互動鍵打開車廂，拿出行動電源。"]
      };
    case "loop":
      return {
        id: "loop",
        title: `找出離開迴圈的走法（${r.loopProgress}／3）`,
        hints: [
          "你又看見自己的機車了。牆上的「夜間巡檢須知」寫了規則。",
          "頭頂燈號閃兩短，箭頭可信；閃三長，要往箭頭的反方向走。而且燈亮時不能越線。",
          "先看燈號決定方向，走到地上黃色斜線前停下，等整排燈熄滅的那幾秒再跨過去。連續做對三次。"
        ]
      };
    case "code":
      return r.items.includes("sheet") ? {
        id: "code",
        title: "找出緊急通話箱的四位密碼",
        hints: [
          "巡檢表寫著「先看水裡，再看背後」。有些字，直接看是看不到的。",
          "前兩碼在路面那片大水窪的倒影裡，後兩碼在機車後照鏡裡。",
          `水窪倒影是 ${l.puddleDigits}，後照鏡是 ${l.mirrorDigits}。在通話箱輸入 ${l.code}。`
        ]
      } : {
        id: "sheet",
        title: "調查避難區",
        hints: ["這一段隧道和剛才不一樣了。", "緊急通話箱旁邊夾著一張紙。", "到右側牆邊的緊急通話箱旁，拿起破損的巡檢表。"]
      };
    case "power":
      return r.fuseIn ? {
        id: "breaker",
        title: "依正確次序復電",
        hints: [
          "次序錯了就會跳電。巡檢表上有口訣。",
          "退水是排水，換氣是抽風，點燈是照明，開門是總控。",
          `依序切上：${l.breakerOrder.map((i) => sf[i]).join("、")}。`
        ]
      } : {
        id: "fuse",
        title: "進入值班室，讓配電箱復電",
        hints: [
          "通話箱下層彈開了，防火門也解鎖了。",
          "拿走通話箱裡的保險絲，再進避難通道。",
          "從通話箱取出保險絲，穿過右側防火門，到值班室內側牆面的配電箱裝上去。"
        ]
      };
    case "exit":
      return {
        id: "exit",
        title: "到隧道口，操作閘門總控",
        hints: [
          "總控台要你輸入「離開的時間」。車上的錶停在 02:44，那是進來的時間。",
          r.amuletHung || r.items.includes("amulet") ? "巡檢表背面寫著交班時間。平安符背面也有字，先看完再撥時間。" : "巡檢表背面寫著交班時間。機車後照鏡上還掛著一個平安符，帶上它，結局會不同。",
          `先把平安符掛上總控台，再撥到 ${l.shiftTime}。撥回 02:44 會重新來過。`
        ]
      };
    case "ended":
      return { id: "ended", title: "", hints: ["", "", ""] };
  }
}
const Fc = 3, Bi = 8, Ko = 5.2, rm = 0.35;
function Ic(r, l) {
  const i = jl((r ^ Math.imul(l + 1013, 2654435761)) >>> 0);
  return i(), { arrow: i() < 0.62 ? 1 : -1, honest: i() < 0.5 };
}
const F3 = (r) => r.honest ? r.arrow : -r.arrow, Um = (r) => (r % Bi + Bi) % Bi, Gc = (r) => Um(r) < Ko;
function I3(r, l) {
  const i = Um(l) - 0.6;
  return i < 0 ? !1 : r.honest ? i < 0.75 && i % 0.45 < 0.22 : i < 3.6 && i % 1.25 < 0.9;
}
function W3(r, l, i) {
  const o = !Gc(i) || !Gc(i - rm) || !Gc(i + rm);
  return l !== F3(r) ? { ok: !1, reason: "dir" } : o ? { ok: !0, reason: "ok" } : { ok: !1, reason: "lit" };
}
function qc() {
  return {
    phase: "ride",
    items: ["phone"],
    seatOpen: !1,
    phoneOn: !1,
    loopProgress: 0,
    seen: { puddle: !1, mirror: !1 },
    codeSolved: !1,
    fuseIn: !1,
    breakers: [],
    powerOn: !1,
    amuletHung: !1,
    ending: null,
    wrong: 0,
    hints: 0,
    hintCost: 0,
    faints: 0
  };
}
const um = ["code", "power", "exit"];
function kr(r, l) {
  return r.items.includes(l) ? !1 : l === "sheet" ? um.includes(r.phase) : l === "amulet" ? um.includes(r.phase) && !r.amuletHung : l === "fuse" ? r.codeSolved && !r.fuseIn : !1;
}
function $3(r, l, i) {
  const o = { state: r, events: [] }, c = (h, ...m) => ({ state: { ...r, ...h }, events: m }), f = (h, m = {}, ...g) => c({ ...m, wrong: r.wrong + 1 }, ...g, { type: "wrong", what: h });
  if (r.phase === "ended") return o;
  switch (l.type) {
    case "breakdown":
      return r.phase === "ride" ? c({ phase: "breakdown" }, { type: "phase", phase: "breakdown" }) : o;
    case "openSeat":
      return r.phase !== "breakdown" || r.seatOpen ? o : c({ seatOpen: !0, items: [...r.items, "powerbank"] }, { type: "item", item: "powerbank" });
    case "combine": {
      const h = /* @__PURE__ */ new Set([l.a, l.b]);
      return r.phase !== "breakdown" || !h.has("phone") || !h.has("powerbank") || !r.items.includes("phone") || !r.items.includes("powerbank") ? o : c(
        { phoneOn: !0, phase: "loop", items: r.items.filter((m) => m !== "powerbank") },
        { type: "phoneOn" },
        { type: "phase", phase: "loop" }
      );
    }
    case "pass": {
      if (r.phase !== "loop") return o;
      if (!l.ok) {
        const g = Math.max(0, r.loopProgress - 1);
        return f("loop", { loopProgress: g }, { type: "loop", ok: !1, progress: g });
      }
      const h = r.loopProgress + 1, m = [{ type: "loop", ok: !0, progress: h }];
      return h < Fc ? c({ loopProgress: h }, ...m) : c({ loopProgress: h, phase: "code" }, ...m, { type: "phase", phase: "code" });
    }
    case "take":
      return kr(r, l.item) ? c({ items: [...r.items, l.item] }, { type: "item", item: l.item }) : o;
    case "see":
      return r.phase !== "code" || r.seen[l.where] ? o : c({ seen: { ...r.seen, [l.where]: !0 } }, { type: "seen", where: l.where });
    case "dial":
      return r.phase !== "code" ? o : l.code !== i.code ? f("code") : c({ codeSolved: !0, phase: "power" }, { type: "codeOk" }, { type: "phase", phase: "power" });
    case "installFuse":
      return r.phase !== "power" || !r.items.includes("fuse") ? o : c({ fuseIn: !0, items: r.items.filter((h) => h !== "fuse") }, { type: "fuseIn" });
    case "breaker": {
      if (r.phase !== "power" || !r.fuseIn || r.breakers.includes(l.id)) return o;
      if (i.breakerOrder[r.breakers.length] !== l.id)
        return f("breaker", { breakers: [] }, { type: "breaker", id: l.id, ok: !1 });
      const h = [...r.breakers, l.id], m = { type: "breaker", id: l.id, ok: !0 };
      return h.length < i.breakerOrder.length ? c({ breakers: h }, m) : c({ breakers: h, powerOn: !0, phase: "exit" }, m, { type: "powerOn" }, { type: "phase", phase: "exit" });
    }
    case "hangAmulet":
      return r.phase !== "exit" || !r.items.includes("amulet") ? o : c({ amuletHung: !0, items: r.items.filter((h) => h !== "amulet") }, { type: "amuletHung" });
    case "setTime": {
      if (r.phase !== "exit") return o;
      if (l.time !== tm && l.time !== i.shiftTime) return f("time");
      const h = l.time === tm ? "again" : r.amuletHung ? "dawn" : "relay";
      return c({ ending: h, phase: "ended" }, { type: "ending", ending: h }, { type: "phase", phase: "ended" });
    }
    case "hint":
      return c({ hints: r.hints + 1, hintCost: r.hintCost + l.tier * 80 });
    case "faint":
      return c({ faints: r.faints + 1 });
  }
}
const Br = 100, P3 = 40;
function ty(r, l) {
  let i = l.safe ? -9 : -2.2;
  return l.safe || (l.lit || (i += 4.4), i += l.presence * 7, l.stuck > 75 && r < 55 && (i += 2.6)), l.gentle && i > 0 && (i *= 0.4), Math.min(Br, Math.max(0, r + i * l.dt));
}
const ey = { loop: 14, code: 16, breaker: 18, time: 18 }, fe = (r, l, i) => Math.min(1, r / l) * Math.exp(-r / i), Bt = (r, l) => Math.sin(2 * Math.PI * r * l);
function un(r) {
  let l = 0;
  return (i) => l += (i - l) * r;
}
const ny = {
  step: () => {
    const r = un(0.16), l = un(0.5);
    return [0.34, (i, o, c) => r(c()) * fe(i, 3e-3, 0.03) * 3 + l(c()) * fe(Math.max(0, i - 0.035), 6e-3, 0.045) * 0.35 + Bt(76 - i * 90, i) * fe(i, 4e-3, 0.035) * 0.5];
  },
  drip: () => [0.5, (r) => Bt(880 + 900 * Math.exp(-r * 55) + r * 260, r) * fe(r, 2e-3, 0.05) * 0.6 + Bt(1460, r) * fe(Math.max(0, r - 0.09), 2e-3, 0.03) * 0.25],
  crackle: () => {
    let r = 0;
    return [0.42, (l, i, o) => (o() > 0.985 && (r = 1), r *= 0.93, o() * r * 0.8 * (1 - l / 0.42) + Math.sign(Bt(120, l)) * 0.05 * r)];
  },
  tick: () => [0.06, (r, l, i) => (Bt(2300, r) * 0.5 + i() * 0.5) * fe(r, 6e-4, 6e-3)],
  clunk: () => {
    const r = un(0.24);
    return [0.55, (l, i, o) => r(o()) * fe(l, 2e-3, 0.03) * 2.4 + Bt(142, l) * fe(l, 2e-3, 0.09) * 0.6 + Bt(318, l) * fe(l, 2e-3, 0.05) * 0.3];
  },
  relay: () => {
    const r = un(0.4);
    return [0.9, (l, i, o) => r(o()) * fe(l, 1e-3, 0.018) * 2 + Bt(62, l) * fe(l, 0.01, 0.28) * 0.9 + r(o()) * fe(Math.max(0, l - 0.06), 2e-3, 0.02) * 1.2];
  },
  metal: () => [2.6, (r) => [97, 151, 233, 377, 521, 803].reduce((l, i, o) => l + Bt(i * (1 + 2e-3 * Math.sin(r * 3 + o)), r) * Math.exp(-r / (1.1 - o * 0.14)) * (0.28 - o * 0.032), 0) * Math.min(1, r / 0.02)],
  beep: () => [0.13, (r) => (Bt(941, r) + Bt(1336, r)) * 0.26 * Math.min(1, r / 4e-3) * Math.min(1, (0.13 - r) / 0.02)],
  error: () => [0.62, (r) => Math.tanh(Bt(196, r) * 3) * 0.3 * (r % 0.31 < 0.2 ? 1 : 0) * Math.min(1, (0.62 - r) / 0.03)],
  chime: () => [2.4, (r) => [523.25, 783.99, 1046.5].reduce((l, i, o) => l + Bt(i, r) * fe(Math.max(0, r - o * 0.11), 0.01, 0.6) * 0.2, 0)],
  breath: () => {
    const r = un(0.09), l = un(0.012);
    return [1.9, (i, o, c) => {
      const f = r(c());
      return (f - l(f)) * Math.sin(Math.min(1, i / 1.9) * Math.PI) ** 2 * 3.4;
    }];
  },
  sting: () => [3.4, (r, l, i) => {
    const o = Math.min(1, r / 0.05) * Math.exp(-r / 0.95);
    return ([174, 184.6, 246.4, 261.8, 369.9].reduce((c, f) => c + Bt(f * (1 - 0.012 * r), r), 0) * 0.13 + i() * 0.05 * Math.exp(-r * 8)) * o;
  }],
  heart: () => [0.5, (r) => Bt(58 - r * 34, r) * fe(r, 6e-3, 0.055) + Bt(50 - r * 20, r) * fe(Math.max(0, r - 0.19), 6e-3, 0.06) * 0.7],
  whoosh: () => {
    let r = 0;
    return [1.5, (l, i, o) => (r += (o() - r) * (0.02 + 0.16 * Math.sin(l / 1.5 * Math.PI)), r * Math.sin(l / 1.5 * Math.PI) * 1.9)];
  },
  paper: () => {
    const r = un(0.62);
    return [0.4, (l, i, o) => (o() - r(o())) * (0.3 + 0.7 * Math.abs(Bt(11, l))) * Math.sin(l / 0.4 * Math.PI) * 0.35];
  },
  stall: () => {
    const r = un(0.2);
    return [1.7, (l, i, o) => {
      const c = 34 * (1 - l / 2.1), f = Math.max(0, Bt(c, l)) ** 5;
      return (r(o()) * 1.6 + Bt(c * 3, l) * 0.5) * f * (1 - l / 1.7);
    }];
  },
  // 老機車的喇叭：電壓不足，越按越走音
  horn: () => [1.8, (r) => {
    const l = 392 * (1 - 0.09 * Math.max(0, r - 0.7)) * (1 + 6e-3 * Bt(11, r));
    return Math.tanh((Bt(l, r) + Bt(l * 1.26, r) * 0.7) * 2.2) * 0.34 * Math.min(1, r / 0.015) * Math.min(1, (1.8 - r) / 0.25);
  }],
  // 機械式電話鈴：兩枚銅鈴交替敲擊
  ring: () => [1.6, (r) => {
    const l = r * 22 % 1, i = Math.floor(r * 22) % 2 ? 1180 : 1390;
    return (Bt(i, r) + Bt(i * 2.41, r) * 0.4) * Math.exp(-l * 1.6) * 0.3 * Math.min(1, r / 0.01) * (r < 1.1 ? 1 : Math.exp(-(r - 1.1) * 9));
  }],
  // 濕掉的手掌拍在水泥上
  slap: () => {
    const r = un(0.3);
    return [0.3, (l, i, o) => r(o()) * fe(l, 1e-3, 0.02) * 3 + Bt(120 - l * 160, l) * fe(l, 2e-3, 0.04) * 0.7 + o() * fe(Math.max(0, l - 0.02), 4e-3, 0.05) * 0.1];
  },
  // 有人從另一側撞鐵門
  bang: () => {
    const r = un(0.12);
    return [1.5, (l, i, o) => r(o()) * fe(l, 1e-3, 0.045) * 4 + Bt(54, l) * fe(l, 2e-3, 0.16) * 0.9 + [143, 211, 338, 467].reduce((c, f, h) => c + Bt(f, l) * Math.exp(-l * (3.4 + h * 1.7)) * 0.15, 0) * Math.min(1, l / 2e-3)];
  },
  // 聽不清楚的低語：以音節節奏切開的氣音
  whisper: () => {
    const r = un(0.5), l = un(0.16);
    return [2.2, (i, o, c) => {
      const f = r(c()), h = Math.max(0, Math.sin(i * 17 + Math.sin(i * 5.3) * 2.2)) ** 1.5;
      return (f - l(f)) * h * Math.sin(i / 2.2 * Math.PI) * 0.95;
    }];
  },
  // 逐漸漲起又突然切斷的低鳴
  dread: () => {
    const r = un(0.03);
    return [2.8, (l, i, o) => {
      const c = (l / 2.8) ** 2.2;
      return (r(o()) * 3 + Bt(41 + l * 5, l) * 0.5 + Bt(43.7 + l * 5.6, l) * 0.4 + Bt(622 + l * 40, l) * 0.05 * c) * c * Math.min(1, (2.8 - l) / 0.03);
    }];
  }
};
function rf(r) {
  let l = r | 1;
  return () => (l ^= l << 13, l ^= l >>> 17, l ^= l << 5, (l >>> 0) / 2147483648 - 1);
}
function ay(r, l) {
  const [i, o] = ny[r](), c = rf(r.length * 7919 + r.charCodeAt(0)), f = new Float32Array(Math.ceil(i * l));
  for (let h = 0; h < f.length; h++) f[h] = Math.max(-1, Math.min(1, o(h / l, h, c)));
  return f;
}
function ly(r, l, i) {
  const o = rf(991), c = new Float32Array(Math.ceil(r * l));
  let f = 0;
  for (let m = 0; m < c.length; m++) {
    const g = o();
    f = (f + 0.02 * g) / 1.02, c[m] = i ? f * 3.4 : g * 0.6;
  }
  const h = Math.floor(r * 0.08);
  for (let m = 0; m < h; m++) {
    const g = m / h;
    c[m] = c[m] * g + c[c.length - h + m] * (1 - g);
  }
  return c.subarray(0, c.length - h);
}
function iy(r, l, i) {
  const o = rf(i ? 5557 : 3331), c = new Float32Array(Math.ceil(r * l));
  let f = 0;
  for (let h = 0; h < c.length; h++) {
    const m = h / r;
    f += (o() - f) * (0.5 * Math.exp(-m * 1.6) + 0.04), c[h] = f * Math.exp(-m * 2.7);
  }
  for (const h of [13, 21, 34, 47, 61, 88]) {
    const m = Math.floor((h + i * 3) / 1e3 * r);
    m < c.length && (c[m] += 0.5 * Math.exp(-h / 60));
  }
  return c;
}
const oy = ["step", "drip", "crackle", "tick", "clunk", "relay", "metal", "beep", "error", "chime", "breath", "sting", "heart", "whoosh", "paper", "stall", "horn", "ring", "slap", "bang", "whisper", "dread"];
class sy {
  ac = null;
  master;
  dry;
  wet;
  buffers = /* @__PURE__ */ new Map();
  loops = /* @__PURE__ */ new Map();
  origin = { x: 0, y: 1.6, d: 0 };
  muted = !1;
  running = !1;
  /** 必須由使用者手勢觸發 */
  unlock() {
    try {
      this.ac || this.build(), this.running && this.ac?.state === "suspended" && this.ac.resume().catch(() => {
      });
    } catch {
      this.ac = null;
    }
  }
  build() {
    const l = new AudioContext({ latencyHint: "interactive" });
    this.ac = l, this.master = l.createGain(), this.master.gain.value = this.muted ? 0 : 0.9;
    const i = l.createDynamicsCompressor();
    i.threshold.value = -14, i.ratio.value = 5, this.master.connect(i).connect(l.destination), this.dry = l.createGain(), this.dry.connect(this.master), this.wet = l.createGain(), this.wet.gain.value = 0.75;
    const o = l.createConvolver(), c = l.createBuffer(2, Math.ceil(l.sampleRate * 2.4), l.sampleRate);
    for (const y of [0, 1]) c.getChannelData(y).set(iy(l.sampleRate, 2.4, y));
    o.buffer = c, this.wet.connect(o).connect(this.master);
    for (const y of oy) {
      const p = ay(y, l.sampleRate), w = l.createBuffer(1, p.length, l.sampleRate);
      w.getChannelData(0).set(p), this.buffers.set(y, w);
    }
    const f = (y) => {
      const p = ly(l.sampleRate, 3, y), w = l.createBuffer(1, p.length, l.sampleRate);
      return w.getChannelData(0).set(p), w;
    }, h = f(!0), m = f(!1), g = (y) => {
      const p = l.createBufferSource();
      return p.buffer = y, p.loop = !0, p;
    }, x = (y, p) => {
      const w = l.createOscillator();
      return w.type = y, w.frequency.value = p, w;
    };
    this.loop("air", [g(h)], 190, !1, 0.3), this.loop("fan", [g(h), x("sawtooth", 47), x("sine", 94)], 260, !0, 0.6), this.loop("tube", [x("sawtooth", 120), x("square", 240)], 1500, !0, 0.15), this.loop("rain", [g(m)], 3600, !1, 0.1), this.loop("engine", [x("sawtooth", 38), x("square", 76), g(h)], 520, !1, 0.4), this.loop("gate", [x("sawtooth", 58), g(h)], 420, !0, 0.7);
  }
  panner(l = 1.6) {
    const i = this.ac.createPanner();
    return i.panningModel = "HRTF", i.distanceModel = "inverse", i.refDistance = l, i.maxDistance = 90, i.rolloffFactor = 1.1, i;
  }
  loop(l, i, o, c, f) {
    const h = this.ac, m = h.createGain();
    m.gain.value = 0;
    const g = h.createBiquadFilter();
    g.type = "lowpass", g.frequency.value = o, i.forEach((w, A) => {
      const M = h.createGain();
      M.gain.value = w instanceof OscillatorNode ? 0.16 / (A + 1) : 0.8, w.connect(M).connect(g), w.start();
    });
    const x = c ? this.panner(3) : null;
    g.connect(m);
    const y = x ? m.connect(x) : m;
    y.connect(this.dry);
    const p = h.createGain();
    p.gain.value = f, y.connect(p).connect(this.wet), this.loops.set(l, { gain: m, pan: x, tone: g, sources: i });
  }
  /** 每幀更新聽者位置與朝向；yaw 與鏡頭相同 */
  listen(l, i, o) {
    if (this.origin = l, !this.ac) return;
    const c = this.ac.listener, f = -Math.sin(i) * Math.cos(o), h = Math.sin(o), m = -Math.cos(i) * Math.cos(o);
    if (c.forwardX) {
      const g = this.ac.currentTime;
      c.forwardX.setTargetAtTime(f, g, 0.02), c.forwardY.setTargetAtTime(h, g, 0.02), c.forwardZ.setTargetAtTime(m, g, 0.02), c.upY.setTargetAtTime(1, g, 0.02);
    } else c.setOrientation?.(f, h, m, 0, 1, 0);
  }
  aim(l, i) {
    const o = i.x - this.origin.x, c = i.y - this.origin.y, f = -(i.d - this.origin.d), h = this.ac.currentTime;
    l.positionX ? (l.positionX.setTargetAtTime(o, h, 0.03), l.positionY.setTargetAtTime(c, h, 0.03), l.positionZ.setTargetAtTime(f, h, 0.03)) : l.setPosition(o, c, f);
  }
  setLoop(l, i, o, c = 1, f) {
    const h = this.loops.get(l);
    if (!h || !this.ac) return;
    const m = this.ac.currentTime;
    h.gain.gain.setTargetAtTime(i, m, 0.08), f && h.tone.frequency.setTargetAtTime(f, m, 0.1);
    for (const g of h.sources) g instanceof OscillatorNode && g.detune.setTargetAtTime(1200 * Math.log2(Math.max(0.05, c)), m, 0.06);
    o && h.pan && this.aim(h.pan, o);
  }
  play(l, i = 1, o, c = {}) {
    const f = this.ac, h = this.buffers.get(l);
    if (!f || !h || this.muted || !this.running) return;
    const m = f.createBufferSource();
    m.buffer = h, m.playbackRate.value = c.rate ?? 1;
    const g = f.createGain();
    g.gain.value = i;
    let x = m.connect(g);
    const y = [g];
    if (c.cut) {
      const w = f.createBiquadFilter();
      w.type = "lowpass", w.frequency.value = c.cut, x = x.connect(w), y.push(w);
    }
    if (o) {
      const w = this.panner(), A = o.x - this.origin.x, M = o.y - this.origin.y, E = -(o.d - this.origin.d);
      w.positionX ? (w.positionX.value = A, w.positionY.value = M, w.positionZ.value = E) : w.setPosition(A, M, E), x = x.connect(w), y.push(w);
    }
    x.connect(this.dry);
    const p = f.createGain();
    p.gain.value = c.send ?? 0.3, x.connect(p).connect(this.wet), y.push(p), m.onended = () => y.forEach((w) => w.disconnect()), m.start(f.currentTime + (c.delay ?? 0));
  }
  setMuted(l) {
    this.muted = l, this.ac && this.master.gain.setTargetAtTime(l ? 0 : 0.9, this.ac.currentTime, 0.03);
  }
  setRunning(l) {
    this.running = l, this.ac && (l ? this.ac.resume().catch(() => {
    }) : this.ac.suspend().catch(() => {
    }));
  }
  /** 心跳：回傳下一次心跳間隔秒數 */
  heartbeat(l, i) {
    const o = ne((l - 28) / 62);
    return o > 0 && this.play("heart", (i ? 0.28 : 0.72) * o, void 0, { send: 0.03 }), 1.05 - o * 0.52;
  }
  dispose() {
    if (this.ac) {
      for (const l of this.loops.values()) for (const i of l.sources) i.stop();
      this.ac.close().catch(() => {
      }), this.ac = null;
    }
  }
}
const ry = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif', Gm = 2048, qm = 1024, Ce = {
  arrow: [0, 0, 640, 200],
  mileage: [0, 210, 300, 300],
  phone: [310, 210, 300, 300],
  notice: [650, 0, 560, 760],
  exit: [1220, 0, 620, 220],
  hydrant: [1220, 230, 300, 300],
  limit: [1530, 230, 300, 300],
  room: [1220, 540, 420, 200],
  door: [0, 520, 300, 420],
  gate: [310, 520, 330, 160],
  tunnel: [650, 770, 1e3, 250],
  panel: [310, 690, 330, 330],
  distance: [1660, 540, 380, 480]
};
function cn(r, [l, i, o, c], f, h) {
  r.fillStyle = f, r.fillRect(l, i, o, c), h && (r.strokeStyle = h, r.lineWidth = 8, r.strokeRect(l + 12, i + 12, o - 24, c - 24));
}
function jt(r, l, i, o, c, f, h = "center", m = 700) {
  r.font = `${m} ${c}px ${ry}`, r.fillStyle = f, r.textAlign = h, r.textBaseline = "middle", r.fillText(l, i, o);
}
function uy(r) {
  const { canvas: l, ctx: i } = Kr(Gm * r, qm * r);
  i.scale(r, r);
  const [o, c, f, h] = Ce.arrow;
  cn(i, Ce.arrow, "#0f5b38"), i.fillStyle = "#e9efe4";
  for (let E = 0; E < 4; E++) {
    const S = o + 60 + E * 140;
    i.beginPath(), i.moveTo(S, c + 28), i.lineTo(S + 58, c + 28), i.lineTo(S + 118, c + h / 2), i.lineTo(S + 58, c + h - 28), i.lineTo(S, c + h - 28), i.lineTo(S + 60, c + h / 2), i.fill();
  }
  i.strokeStyle = "#e9efe4", i.lineWidth = 6, i.strokeRect(o + 8, c + 8, f - 16, h - 16), cn(i, Ce.mileage, "#e4e2d6", "#1c3d6e"), jt(i, "辛亥隧道", 150, 275, 48, "#1c3d6e"), jt(i, "0K", 150, 350, 76, "#1c3d6e"), jt(i, "+244", 150, 440, 84, "#1c3d6e"), cn(i, Ce.phone, "#c96a12", "#f5ecd8"), jt(i, "SOS", 460, 300, 104, "#f8f1e0"), jt(i, "緊急電話", 460, 420, 56, "#f8f1e0");
  const [m, g, x, y] = Ce.notice;
  cn(i, Ce.notice, "#d9d3bd", "#6b2018"), jt(i, "夜間巡檢須知", m + x / 2, g + 74, 58, "#8c2418"), i.fillStyle = "#6b2018", i.fillRect(m + 50, g + 120, x - 100, 5), ["一、燈亮時，勿越地面黃線。", "　　燈滅再走。", "二、燈號兩短，箭頭可信。", "三、燈號三長，箭頭說謊，", "　　請往反方向。", "四、連續三次無誤，", "　　即可離開本段。"].forEach((E, S) => jt(i, E, m + 46, g + 176 + S * 62, 38, "#2b2620", "left", 600)), jt(i, "五、看見自己的車，不要停留。", m + 46, g + 640, 34, "#7d1f16", "left", 600), jt(i, "隧道巡檢班", m + x - 50, g + y - 54, 30, "#2b2620", "right", 500), i.fillStyle = "rgba(70,45,20,.2)", i.beginPath(), i.ellipse(m + 430, g + 560, 120, 190, 0.3, 0, 7), i.fill();
  const [w, A] = Ce.exit;
  cn(i, Ce.exit, "#0b7a47"), jt(i, "避難出口", w + 390, A + 82, 88, "#f2fff6"), jt(i, "EMERGENCY EXIT", w + 390, A + 164, 42, "#f2fff6"), i.strokeStyle = i.fillStyle = "#f2fff6", i.lineWidth = 20, i.lineCap = i.lineJoin = "round", i.beginPath(), i.arc(w + 118, A + 44, 20, 0, 7), i.fill();
  for (const E of [[104, 78, 78, 128, 100, 158, 78, 200], [82, 128, 44, 160], [106, 84, 146, 108, 172, 92], [100, 84, 66, 92, 50, 122]]) {
    i.beginPath(), i.moveTo(w + E[0], A + E[1]);
    for (let S = 2; S < E.length; S += 2) i.lineTo(w + E[S], A + E[S + 1]);
    i.stroke();
  }
  cn(i, Ce.hydrant, "#a51d16", "#efe6d6"), jt(i, "消防栓", 1370, 340, 82, "#f4ecdc"), jt(i, "HYDRANT", 1370, 440, 44, "#f4ecdc"), cn(i, Ce.limit, "#5a5d5c"), i.fillStyle = "#f0ede2", i.beginPath(), i.arc(1680, 380, 142, 0, 7), i.fill(), i.strokeStyle = "#b3201a", i.lineWidth = 30, i.beginPath(), i.arc(1680, 380, 124, 0, 7), i.stroke(), jt(i, "50", 1680, 388, 140, "#17181a"), cn(i, Ce.room, "#23405e", "#dfe3e0"), jt(i, "夜間值班室", 1430, 610, 62, "#eef1ec"), jt(i, "非工作人員請勿進入", 1430, 684, 34, "#eef1ec"), cn(i, Ce.door, "#8f1f18", "#ece2cf"), jt(i, "防火門", 150, 610, 78, "#f3eada"), jt(i, "平時關閉", 150, 720, 50, "#f3eada"), jt(i, "嚴禁上鎖", 150, 800, 50, "#f3eada"), jt(i, "避難通道", 150, 880, 44, "#f3eada"), cn(i, Ce.gate, "#22262a", "#c79a35"), jt(i, "閘門總控", 475, 580, 60, "#e8c46a"), jt(i, "輸入離開的時間", 475, 638, 30, "#e8c46a"), cn(i, Ce.tunnel, "#17452f"), jt(i, "辛亥隧道", 1150, 860, 150, "#efeee0"), jt(i, "XINHAI TUNNEL", 1150, 972, 58, "#efeee0"), cn(i, Ce.panel, "#c9c4b2", "#333"), jt(i, "配電箱", 475, 760, 66, "#262626"), jt(i, "次序錯誤將跳脫", 475, 838, 36, "#8c2418"), jt(i, "⚡ 380V", 475, 930, 64, "#8c2418"), cn(i, Ce.distance, "#0f5b38", "#e9efe4"), jt(i, "出口", 1850, 640, 96, "#eef3e8"), jt(i, "244", 1850, 790, 150, "#eef3e8"), jt(i, "公尺", 1850, 920, 74, "#eef3e8");
  const M = new b.CanvasTexture(l);
  return M.colorSpace = b.SRGBColorSpace, M.anisotropy = 8, M;
}
function Je(r, l, i, o, c, f = 0.55, h = 16777215) {
  const [m, g, x, y] = Ce[r], p = new b.PlaneGeometry(l, i).toNonIndexed(), w = p.getAttribute("uv");
  for (let O = 0; O < w.count; O++) w.setXY(O, (m + 2 + w.getX(O) * (x - 4)) / Gm, 1 - (g + y - 2 - w.getY(O) * (y - 4)) / qm);
  const A = w.count, M = new b.Color(h), E = new Float32Array(A * 3), S = new Float32Array(A * 4);
  for (let O = 0; O < A; O++)
    M.toArray(E, O * 3), S.set([0.42, 0, o, f], O * 4);
  return p.setAttribute("color", new b.BufferAttribute(E, 3)), p.setAttribute("aSurf", new b.BufferAttribute(S, 4)), p.applyMatrix4(c);
}
const ke = (r, l, i, o = 0, c = 0, f = 0) => new b.Matrix4().compose(new b.Vector3(r, l, i), new b.Quaternion().setFromEuler(new b.Euler(c, o, f, "YXZ")), new b.Vector3(1, 1, 1));
function Jo(r, l) {
  const { canvas: i, ctx: o } = Kr(r, r), c = o.createImageData(r, r);
  return l(c.data), o.putImageData(c, 0, 0), i;
}
function Fo(r, l, i) {
  const o = new b.CanvasTexture(r);
  return o.wrapS = o.wrapT = b.RepeatWrapping, o.anisotropy = i, l && (o.colorSpace = b.SRGBColorSpace), o;
}
const Io = (r, l) => ((l - 1 - Math.floor(r / l)) * l + r % l) * 4;
function uf(r, l, i, o = 4) {
  return Fo(
    Jo(l, (c) => {
      for (let f = 0; f < l; f++) {
        const h = (f + 1) % l * l, m = (f + l - 1) % l * l;
        for (let g = 0; g < l; g++) {
          const x = (r[f * l + (g + 1) % l] - r[f * l + (g + l - 1) % l]) * i, y = (r[h + g] - r[m + g]) * i, p = 1 / Math.sqrt(x * x + y * y + 1), w = Io(f * l + g, l);
          c[w] = (-x * p * 0.5 + 0.5) * 255, c[w + 1] = (-y * p * 0.5 + 0.5) * 255, c[w + 2] = (p * 0.5 + 0.5) * 255, c[w + 3] = 255;
        }
      }
    }),
    !1,
    o
  );
}
function Hm(r, l, i, o, c) {
  const f = new Uint8ClampedArray(r * r), h = new Float32Array(4), m = Fo(
    Jo(r, (x) => {
      for (let y = 0; y < r * r; y++) {
        c(y, h);
        const p = Io(y, r);
        x[p] = h[0] * 255, x[p + 1] = h[1] * 255, x[p + 2] = h[2] * 255, x[p + 3] = 255, f[y] = h[3] * 255;
      }
    }),
    !0,
    o
  ), g = Fo(
    Jo(r, (x) => {
      for (let y = 0; y < r * r; y++) {
        const p = Io(y, r);
        x[p] = x[p + 1] = x[p + 2] = f[y], x[p + 3] = 255;
      }
    }),
    !1,
    o
  );
  return { map: m, roughnessMap: g, normalMap: uf(l, r, i, o) };
}
function cf(r, l, i, o) {
  const c = new Float32Array(r * r);
  for (let f = 0; f < l; f++) {
    let h = i() * r, m = i() * r, g = i() * Math.PI * 2;
    for (let x = 0; x < o; x++) {
      g += (i() - 0.5) * 0.7, h += Math.cos(g), m += Math.sin(g);
      const y = (Math.floor(h) % r + r) % r, p = (Math.floor(m) % r + r) % r, w = 1 - x / o;
      c[p * r + y] = Math.max(c[p * r + y], w), c[p * r + (y + 1) % r] = Math.max(c[p * r + (y + 1) % r], w * 0.5);
    }
  }
  return c;
}
const Wc = 9.14;
function cy(r, l) {
  const i = jl(911), o = r * r, c = Fe(r, 4, 3, 4, 11), f = Fe(r, 14, 11, 4, 23), h = Fe(r, 128, 98, 3, 37, 0.7), m = Fe(r, 60, 3, 3, 53), g = cf(r, 16, i, r * 0.45), x = new Float32Array(o), y = new Float32Array(o), p = new Float32Array(o);
  for (let E = 0; E < 34; E++) {
    const S = i() * r, O = r * _t(0.35, 0.98, i()), U = r * _t(0.2, 0.75, i()), J = r / 1024 * _t(5, 30, i() * i()), Z = i() < 0.3, F = _t(0.35, 1, i());
    let $ = S;
    for (let Y = Math.floor(O); Y > Math.max(0, O - U); Y--) {
      const nt = (O - Y) / U;
      $ += (i() - 0.5) * 0.9;
      const ut = J * (0.6 + nt * 0.9), wt = Math.ceil(ut * 2);
      for (let P = -wt; P <= wt; P++) {
        const k = Y * r + (Math.floor($ + P) % r + r) % r, V = Math.exp(-(P * P) / (ut * ut)) * F * (1 - nt * nt) * Math.min(1, nt * 12);
        x[k] = Math.max(x[k], V), Z && (p[k] = Math.max(p[k], V * (1 - nt)));
        const I = Math.exp(-(((Math.abs(P) - ut * 1.15) / (ut * 0.4)) ** 2)) * F * (1 - nt);
        y[k] = Math.max(y[k], I * 0.85);
      }
    }
  }
  const w = new Float32Array(o), A = new Float32Array(o), M = new Float32Array(o);
  for (let E = 0; E < o; E++) {
    const S = E % r / r, U = Math.floor(E / r) / r * Wc, J = (f[E] - 0.5) * 0.06, Z = Math.min(Math.abs(S * 12 % 3 - 0), 3 - S * 12 % 3), F = Math.min(Math.abs(U - 2.75), Math.abs(U - 4.9), Math.abs(U - 7.05)), $ = Math.max(1 - Z / 0.022, 1 - F / 0.022, 0);
    M[E] = $;
    const Y = (S * 12 + 0.75) % 1.5 - 0.75, nt = (U + 0.4) % 1.05 - 0.525, ut = U > 2.9 ? Jt(0.032, 0.02, Math.hypot(Y, nt)) : 0, wt = Jt(2.62 + J, 2.55 + J, U), P = Jt(0.47, 0.5, f[E] * 0.62 + c[E] * 0.38 - x[E] * 0.13 - Jt(0.55, 0, U) * 0.12 + 0.035);
    A[E] = wt * P, y[E] = ne(y[E] * Jt(0.4, 0.62, f[E]) * 1.4 + Jt(0.66, 0.78, f[E] * 0.7 + c[E] * 0.4) * 0.6), w[E] = h[E] * 0.5 + f[E] * 1.6 + A[E] * 0.9 + y[E] * (0.25 + h[E] * 1.5) - $ * 3.4 - ut * 5 - g[E] * 2.2 - x[E] * 0.3;
  }
  return Hm(r, w, r / 1024 * 1.55, l, (E, S) => {
    const U = Math.floor(E / r) / r * Wc, J = 0.3 + (c[E] - 0.5) * 0.24 + (f[E] - 0.5) * 0.18 + (h[E] - 0.5) * 0.12;
    let Z = J * 1.02, F = J * 0.99, $ = J * 0.93;
    const Y = A[E], nt = 0.82 + (f[E] - 0.5) * 0.35 + (h[E] - 0.5) * 0.1;
    Z = _t(Z, 0.63 * nt, Y), F = _t(F, 0.6 * nt, Y), $ = _t($, 0.51 * nt, Y);
    const wt = (1 - ne(Jt(0.85, 0.05, U + (m[E] - 0.5) * 0.7) * 0.7 + Jt(5, 9, U) * 0.3 + (m[E] - 0.45) * 0.3) * 0.62) * (1 - x[E] * 0.56) * (1 - g[E] * 0.6) * (1 - M[E] * 0.5);
    Z *= wt, F *= wt, $ *= wt;
    const P = p[E] * 0.6;
    Z = _t(Z, 0.29, P), F = _t(F, 0.13, P), $ = _t($, 0.055, P);
    const k = y[E] * 0.72, V = 0.72 + h[E] * 0.16;
    S[0] = _t(Z, V, k), S[1] = _t(F, V * 0.985, k), S[2] = _t($, V * 0.93, k), S[3] = ne(_t(_t(0.9, 0.62, Y), 0.96, k) - x[E] * 0.4 + (h[E] - 0.5) * 0.14);
  });
}
function fy(r, l) {
  const i = jl(404), o = r * r, c = Fe(r, 3, 3, 4, 71), f = Fe(r, 150, 150, 2, 73), h = new Float32Array(o), m = new Float32Array(o), g = r / 1024;
  for (let p = 0; p < 21e3; p++) {
    const w = g * _t(2, 5.4, i() * i()), A = i() * r, M = i() * r, E = i(), S = _t(0.4, 1, i()), O = Math.ceil(w);
    for (let U = -O; U <= O; U++)
      for (let J = -O; J <= O; J++) {
        const Z = Math.hypot(J, U) / w;
        if (Z >= 1) continue;
        const F = (Math.floor(M + U) + r) % r * r + (Math.floor(A + J) + r) % r, $ = Math.sqrt(1 - Z * Z) * S;
        $ > h[F] && (h[F] = $, m[F] = E);
      }
  }
  const x = cf(r, 9, i, r * 0.9), y = new Float32Array(o);
  for (let p = 0; p < o; p++) y[p] = h[p] * 1.5 + f[p] * 0.6 + c[p] * 2 - x[p] * 3;
  return Hm(r, y, g * 1.5, l, (p, w) => {
    const A = 0.075 + h[p] * (0.035 + m[p] * 0.085) + (c[p] - 0.5) * 0.06 + (f[p] - 0.5) * 0.03, M = Math.max(0.02, A * (1 - x[p] * 0.7));
    w[0] = M * 1.03, w[1] = M, w[2] = M * 0.97, w[3] = ne(0.92 - m[p] * h[p] * 0.16 + (f[p] - 0.5) * 0.08);
  });
}
function hy(r) {
  const l = jl(88), i = Fe(r, 5, 5, 5, 201), o = Fe(r, 90, 90, 3, 203, 0.7), c = Fe(r, 26, 26, 3, 207), f = cf(r, 90, l, r * 0.12);
  return Fo(
    Jo(r, (h) => {
      for (let m = 0; m < r * r; m++) {
        const g = Io(m, r);
        h[g] = Jt(0.28, 0.72, i[m]) * 255, h[g + 1] = ne(Jt(0.6, 0.75, c[m]) * 0.7 + f[m]) * 255, h[g + 2] = o[m] * 255, h[g + 3] = 255;
      }
    }),
    !1,
    4
  );
}
function dy(r) {
  const l = Fe(r, 60, 60, 3, 301, 0.8), i = Fe(r, 17, 17, 3, 307), o = new Float32Array(l.length);
  for (let c = 0; c < o.length; c++) o[c] = l[c] * 1.6 + i[c] * 1.2 - Jt(0.68, 0.76, l[c] * 0.4 + i[c] * 0.6) * 2.4;
  return uf(o, r, 1.7, 4);
}
function my(r) {
  const l = Fe(r, 5, 5, 4, 401), i = new Float32Array(r * r), o = 64;
  for (let c = 0; c < i.length; c++) {
    const f = c % r / r * o, h = Math.floor(c / r) / r * o, m = Math.sin((f + h) * Math.PI) * 0.5 + Math.sin((f - h) * Math.PI) * 0.22;
    i[c] = m * 0.5 + l[c] * 3.6;
  }
  return uf(i, r, 1.05, 4);
}
function gy(r) {
  const l = Fe(r, 9, 6, 4, 501), i = Fe(r, 40, 40, 2, 503);
  return Fo(
    Jo(r, (o) => {
      for (let c = 0; c < r * r; c++) {
        const f = Io(c, r);
        o[f] = o[f + 1] = o[f + 2] = ne(l[c] * 0.94 + i[c] * 0.06) * 255, o[f + 3] = 255;
      }
    }),
    !1,
    2
  );
}
function py() {
  const { canvas: r, ctx: l } = Kr(128, 128), i = l.createRadialGradient(64, 64, 0, 64, 64, 64);
  return i.addColorStop(0, "rgba(255,255,255,1)"), i.addColorStop(0.12, "rgba(255,255,255,.5)"), i.addColorStop(0.4, "rgba(255,255,255,.12)"), i.addColorStop(1, "rgba(255,255,255,0)"), l.fillStyle = i, l.fillRect(0, 0, 128, 128), new b.CanvasTexture(r);
}
const yy = {
  low: { id: "low", texture: 512, samples: 0, shadow: 512, reflect: 0.3, mirror: 160, maxRatio: 1, voxel: 0.017 },
  mid: { id: "mid", texture: 1024, samples: 0, shadow: 1024, reflect: 0.4, mirror: 256, maxRatio: 1, voxel: 0.0125 },
  high: { id: "high", texture: 1024, samples: 4, shadow: 2048, reflect: 0.5, mirror: 384, maxRatio: 1.6, voxel: 0.0105 }
}, Hc = "retro = max(-vSurf.z, 0.);";
class ff {
  constructor(l) {
    this.quality = l;
    const i = l.texture / 2;
    this.field = new E3(this.own(hy(i)), this.own(my(i)));
  }
  field;
  reflect = { value: null };
  reflectMatrix = { value: new b.Matrix4() };
  bigPuddle = { value: new b.Vector4(0, -9999, 1, 1) };
  hatch = { value: 0 };
  wall;
  road;
  /** 粗糙零件 */
  kit;
  /** 烤漆與亮面塑膠 */
  gloss;
  sign;
  lampGlass;
  fan;
  glow;
  owned = [];
  own(l) {
    return this.owned.push(l), l;
  }
  static async create(l, i) {
    await i(0.02, "混凝土與鏽蝕");
    const o = new ff(l), c = l.id === "low" ? 2 : 8;
    await i(0.1, "滲水與壁癌");
    const f = cy(l.texture, c);
    await i(0.24, "潮濕柏油");
    const h = fy(l.texture, c);
    await i(0.34, "標誌與告示");
    const m = o.own(dy(l.texture / 2)), g = o.own(gy(512)), x = o.own(uy(l.id === "low" ? 0.5 : 1));
    o.glow = o.own(py());
    for (const p of [f, h]) Object.values(p).forEach((w) => o.own(w));
    const y = o.field;
    return o.wall = o.own(Ke(new b.MeshStandardMaterial({ ...f, roughness: 1, normalScale: new b.Vector2(1.15, 1.15) }), y, { detail: m })), o.road = o.own(
      Ke(new b.MeshStandardMaterial({ ...h, roughness: 1 }), y, {
        detail: m,
        road: { puddle: g, reflect: o.reflect, matrix: o.reflectMatrix, big: o.bigPuddle, hatch: o.hatch }
      })
    ), o.kit = o.own(Ke(new b.MeshStandardMaterial({ vertexColors: !0 }), y, { kit: !0, retro: Hc })), o.gloss = o.own(Ke(new b.MeshPhysicalMaterial({ vertexColors: !0, clearcoat: 1, clearcoatRoughness: 0.14 }), y, { kit: !0, retro: Hc })), o.sign = o.own(Ke(new b.MeshStandardMaterial({ vertexColors: !0, map: x }), y, { kit: !0, retro: Hc })), o.lampGlass = o.own(Ke(new b.MeshStandardMaterial({ color: 9077362, roughness: 0.25 }), y, { lampGlass: !0 })), o.fan = o.own(Ke(new b.MeshStandardMaterial({ vertexColors: !0 }), y, { kit: !0, fan: !0 })), o;
  }
  dispose() {
    this.owned.forEach((l) => l.dispose()), this.field.dispose();
  }
}
const Rr = 3, aa = 5, Ri = 1.6, jr = 4.6, qn = 3.9, Ot = 0.27, ge = { from: 20, to: 22.2, top: 2.45 }, pe = { color: 8225413, rough: 0.5, metal: 0.85, wear: 0.8 }, Aa = { color: 2369322, rough: 0.6, metal: 0.4, wear: 0.6 }, cm = { color: 16756784, rough: 0.3, retro: 5, wear: 0.2 }, vy = { color: 14692384, rough: 0.3, retro: 5, wear: 0.2 };
function xy(r, l = 0) {
  const i = [
    { x: aa, y: 0 },
    { x: aa, y: Ri / 2 },
    { x: aa, y: Ri }
  ];
  for (let c = 1; c <= r; c++) {
    const f = c / r * (Math.PI / 2);
    i.push({ x: aa * Math.cos(f), y: Ri + jr * Math.sin(f) });
  }
  let o = 0;
  return i.map((c, f) => {
    f && (o += Math.hypot(c.x - i[f - 1].x, c.y - i[f - 1].y));
    const h = c.y - Ri, m = h <= 0 ? { x: -1, y: 0 } : { x: -c.x / (aa * aa), y: -h / (jr * jr) }, g = Math.hypot(m.x, m.y);
    return { x: c.x + m.x / g * l, y: c.y + m.y / g * l, nx: m.x / g, ny: m.y / g, s: Math.min(1, o / Wc) };
  });
}
function Lc(r, l = 0, i) {
  const o = xy(14, l), c = i ? by(o, i.top) : o, f = [], h = [], m = [], g = [];
  for (const y of [1, -1]) {
    const p = y === 1 ? c : o, w = f.length / 3;
    for (const M of r)
      for (const E of p)
        f.push(E.x * y, E.y, -M), h.push(E.nx * y, E.ny, 0), m.push(M / 12 + (y === 1 ? 0 : 0.37), E.s);
    const A = p.length;
    for (let M = 0; M < r.length - 1; M++)
      for (let E = 0; E < A - 1; E++) {
        if (i && y === 1 && r[M] >= i.from - 1e-3 && r[M + 1] <= i.to + 1e-3 && p[E + 1].y <= i.top + 1e-3) continue;
        const S = w + M * A + E;
        y === 1 ? g.push(S, S + 1, S + A, S + 1, S + A + 1, S + A) : g.push(S, S + A, S + 1, S + 1, S + A, S + A + 1);
      }
  }
  const x = new b.BufferGeometry();
  return x.setAttribute("position", new b.Float32BufferAttribute(f, 3)), x.setAttribute("normal", new b.Float32BufferAttribute(h, 3)), x.setAttribute("uv", new b.Float32BufferAttribute(m, 2)), x.setIndex(g), x;
}
function by(r, l) {
  const i = r.findIndex((m) => m.y > l), o = r[i - 1], c = r[i], f = (l - o.y) / (c.y - o.y), h = (m) => o[m] + (c[m] - o[m]) * f;
  return [...r.slice(0, i), { x: h("x"), y: l, nx: h("nx"), ny: h("ny"), s: h("s") }, ...r.slice(i)];
}
const wy = (r) => r <= Ri ? aa : aa * Math.sqrt(Math.max(0, 1 - ((r - Ri) / jr) ** 2));
function My() {
  const r = new Ft(1), l = { color: 7828330, rough: 0.88, wear: 1 }, i = { color: 11045434, rough: 0.7, wear: 1 };
  for (const o of [1, -1]) {
    r.slab(aa - qn - 0.16, Ot, gt, l, { at: [o * (qn + 0.16 + (aa - qn - 0.16) / 2), Ot / 2, -gt / 2] });
    for (let c = 0; c < 24; c++) r.box(0.18, Ot + 0.012, 1.985, c % 2 ? l : i, { at: [o * (qn + 0.08), (Ot + 0.012) / 2, -c * 2 - 1] }, 0.028);
    for (let c = 0; c < 32; c++) r.slab(0.9, 4e-3, 0.014, { color: 1776152, rough: 1, wear: 0 }, { at: [o * (qn + 0.62), Ot + 1e-3, -c * 1.5 - 0.75] });
  }
  return r.build();
}
function Sy() {
  const r = new Ft(1), l = new Ft(1);
  for (let i = 0; i < gt / Gr; i++) {
    const o = -(i * Gr + 3), c = Lm(i), f = c * 0.42;
    r.box(0.44, 0.13, 0.78, pe, { at: [c * (On + 0.03), Un + 0.13, o], rot: [0, 0, -f] }, 0.03), r.box(0.5, 0.03, 0.86, Aa, { at: [c * (On + 0.01), Un + 0.06, o], rot: [0, 0, -f] }, 0.01);
    for (const h of [-1, 1]) l.slab(0.05, 0.34, 0.05, pe, { at: [c * (On + 0.12), Un + 0.32, o + h * 0.26], rot: [0, 0, -f] });
    l.tube([[c * (On + 0.1), Un + 0.2, o + 0.3], [c * (On + 0.4), Un + 0.1, o + 0.5], [c * 3.8, 4.15, o + 0.6]], 0.013, Aa, void 0, 6);
  }
  for (const i of [1, -1]) {
    const o = i * 3.9;
    for (const h of [-0.13, 0.13]) r.slab(0.02, 0.07, gt, pe, { at: [o + h, 4.02, -gt / 2] });
    for (let h = 0; h < 48; h++) l.slab(0.26, 0.015, 0.03, pe, { at: [o, 4, -h - 0.5] });
    for (let h = 0; h < 16; h++)
      l.slab(0.42, 0.035, 0.035, pe, { at: [o + i * 0.12, 3.97, -h * 3 - 1.5] }), l.slab(0.03, 0.34, 0.03, pe, { at: [o - i * 0.1, 4.14, -h * 3 - 1.5] });
    [0.022, 0.03, 0.018].forEach((h, m) => r.add(new b.CylinderGeometry(h, h, gt, 7), { color: [1513498, 2302497, 3806740][m], rough: 0.7, wear: 0.4 }, { at: [o - 0.07 + m * 0.07, 4.035 + h, -gt / 2], rot: [Math.PI / 2, 0, 0] }));
    const c = i < 0 ? { color: 9051156, rough: 0.45, metal: 0.3, wear: 0.9 } : pe, f = i < 0 ? 0.065 : 0.028;
    r.add(new b.CylinderGeometry(f, f, gt, 10), c, { at: [i * 4.6, 3.05, -gt / 2], rot: [Math.PI / 2, 0, 0] });
    for (let h = 0; h < 16; h++)
      l.slab(0.16, 0.03, 0.05, pe, { at: [i * 4.66, 3.05 - f - 0.01, -h * 3 - 0.7] }), h % 4 === 0 && l.cyl(f * 1.45, f * 1.45, 0.1, c, { at: [i * 4.6, 3.05, -h * 3 - 2.2], rot: [Math.PI / 2, 0, 0] }, 12);
    for (let h = 0; h < 8; h++) {
      const m = -(h * 6 + 1.5);
      l.box(0.05, 0.2, 0.13, Aa, { at: [i * 4.97, 0.98, m] }, 0.012), r.slab(0.02, 0.15, 0.09, i > 0 ? cm : vy, { at: [i * 4.94, 0.98, m] });
    }
  }
  for (let i = 0; i < 8; i++) {
    const o = -(i * 6 + 4.5);
    l.box(0.1, 0.03, 0.1, pe, { at: [0, 0.012, o] }, 0.012), r.slab(0.08, 0.016, 0.02, cm, { at: [0, 0.02, o + 0.048] });
  }
  for (let i = 0; i < 24; i++) r.cyl(0.026, 0.03, 0.92, pe, { at: [-qn - 0.1, Ot + 0.46, -i * 2 - 1] }, 6);
  for (const i of [0.5, 0.92]) r.add(new b.CylinderGeometry(0.026, 0.026, gt, 8), pe, { at: [-qn - 0.1, Ot + i, -gt / 2], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 4; i++)
    for (const o of [1, -1]) {
      const c = -(i * 12 + 7);
      l.slab(0.36, 0.012, 0.6, { color: 394758, rough: 1, wear: 0 }, { at: [o * 3.66, 2e-3, c] });
      for (let f = 0; f < 8; f++) l.slab(0.36, 0.022, 0.03, pe, { at: [o * 3.66, 6e-3, c - 0.26 + f * 0.075] });
    }
  for (const i of [1, -1]) {
    const o = [i * Oa.x, Oa.y, -39], c = { color: 6121059, rough: 0.5, metal: 0.6, wear: 0.9 };
    r.lathe([[0.4, -1.3], [0.47, -1.36], [0.49, -1.28], [0.44, -1.1], [0.44, 1.1], [0.49, 1.28], [0.47, 1.36], [0.4, 1.3], [0.385, 1.1], [0.385, -1.1], [0.4, -1.3]], c, { at: o, rot: [Math.PI / 2, 0, 0] }, 20);
    for (const f of [-0.8, 0, 0.8]) r.add(new b.TorusGeometry(0.45, 0.018, 4, 20), pe, { at: [o[0], o[1], o[2] + f] });
    for (const f of [-0.8, 0.8]) for (const h of [-1, 1]) r.cyl(0.02, 0.02, 0.62, pe, { at: [o[0] + h * 0.36, o[1] + 0.5, o[2] + f], rot: [0, 0, -h * 0.12] }, 8);
    r.lathe([[0, 0.34], [0.07, 0.3], [0.12, 0.16], [0.13, -0.5], [0, -0.52]], Aa, { at: [o[0], o[1], o[2] + 0.7], rot: [Math.PI / 2, 0, 0] }, 16), r.box(0.22, 0.16, 0.3, Aa, { at: [o[0], o[1] - 0.5, o[2]] });
  }
  r.box(0.28, 0.95, 0.75, { color: 10361620, rough: 0.4, metal: 0.2, wear: 0.8 }, { at: [-4.86, 1.25, -30] }, 0.03), r.box(0.03, 0.8, 0.6, { color: 8787215, rough: 0.4, metal: 0.2, wear: 0.8 }, { at: [-4.71, 1.25, -30] }, 0.012), r.box(0.04, 0.16, 0.03, pe, { at: [-4.685, 1.25, -30 - 0.23] }, 8e-3), r.sphere(0.055, { color: 16722456, rough: 0.25, emit: 2.4, wear: 0 }, { at: [-4.8, 1.86, -30], scale: [1, 1, 1] });
  for (const i of [1, -1]) r.box(0.16, 2.6, 0.5, { color: 7170658, rough: 0.9, wear: 1 }, { at: [i * 4.95, 1.3, -47.7] }, 0.03);
  return r.box(0.04, 0.68, 0.68, pe, { at: [4.92, 1.95, -2.4] }, 0.012), { core: r.build(), detail: l.build() };
}
const Oa = { x: 1.05, y: 5.05, d: 39 }, Lm = (r) => ((-r - 1) % 2 + 2) % 2 === 0 ? 1 : -1;
function Ty() {
  const r = Array.from({ length: gt / Gr }, (l, i) => {
    const o = Lm(i);
    return new b.BoxGeometry(0.36, 0.025, 0.66).applyMatrix4(ke(o * (On + 5e-3), Un + 0.043, -(i * Gr + 3), 0, 0, -o * 0.42));
  });
  return Hn(r);
}
function Ey() {
  const r = new Ft(), l = { color: 9146252, rough: 0.4, metal: 0.8, wear: 0.7 };
  r.cyl(0.11, 0.11, 0.1, Aa, { rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 7; i++) {
    const o = new b.BoxGeometry(0.115, 0.26, 0.012).applyMatrix4(ke(0, 0.24, 0, 0.62));
    r.add(o.applyMatrix4(new b.Matrix4().makeRotationZ(i / 7 * Math.PI * 2)), l);
  }
  return r.build();
}
function Ay() {
  return Hn([
    Je("mileage", 0.64, 0.64, -1.1, ke(4.895, 1.95, -2.4, -Math.PI / 2)),
    Je("hydrant", 0.44, 0.44, -0.8, ke(-4.69, 1.42, -30 + 0.02, Math.PI / 2)),
    Je("limit", 0.6, 0.6, -1, ke(-4.87, 2.15, -12, Math.PI / 2))
  ]);
}
const qo = [
  [1, 14],
  [-1, 21],
  [1, 38]
];
function Oy() {
  const r = new Ft(1);
  for (const [l, i] of qo) r.box(0.05, 0.62, 1.86, pe, { at: [l * 4.95, 1.75, -i] }, 0.014);
  r.box(0.05, 1.32, 0.98, { color: 5061418, rough: 0.8, wear: 0.9 }, { at: [4.95, 1.62, -Hr] }, 0.016), r.box(0.1, 0.05, 1.05, Aa, { at: [4.92, 2.32, -Hr] });
  for (const l of [-1, 1]) r.cyl(0.018, 0.018, 1.5, pe, { at: [l * 0.5, 5.3, -24] }, 8);
  r.box(1.3, 0.5, 0.26, Aa, { at: [0, 4.4, -24] }, 0.04);
  for (const l of [1, -1])
    for (const i of [-0.36, 0.36])
      r.lathe([[0.2, 0], [0.2, 0.18], [0.185, 0.18], [0.185, 0]], Aa, { at: [i, 4.4, -24 + l * 0.12], rot: [l * Math.PI / 2, 0, 0] });
  return r.build();
}
const Hr = 8;
function Ny() {
  const r = [];
  for (const l of [1, -1])
    for (const i of [-0.36, 0.36]) {
      const o = new b.SphereGeometry(0.18, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      o.scale(1, 0.35, 1), o.rotateX(l * Math.PI / 2), r.push(o.translate(i, 4.4, -24 + l * 0.13));
    }
  return Hn(r);
}
const zy = new b.Matrix4(), fm = new b.Matrix4(), hm = new b.Color(), Cy = [
  { slots: [0], detail: !0 },
  { slots: [1], detail: !0 },
  { slots: [-1], detail: !0 },
  { slots: [2, 3], detail: !1 },
  { slots: [-2, -3], detail: !1 }
], dm = new b.Vector3(0, 3, -gt / 2);
class Ry {
  group = new b.Group();
  batches;
  openShell;
  /** 可見範圍兩端的封板，完全隱沒在霧中 */
  caps;
  center = NaN;
  layoutKey = "";
  constructor(l) {
    const i = [0, 12, 24, 36, 48], o = l.own(Lc(i)), c = l.own(new b.PlaneGeometry(qn * 2 + 0.16, gt, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -gt / 2)), f = c.getAttribute("uv"), h = c.getAttribute("position");
    for (let Z = 0; Z < f.count; Z++) f.setXY(Z, h.getX(Z) / 4, h.getZ(Z) / 4);
    const m = l.own(My()), { core: g, detail: x } = Sy();
    l.own(g), l.own(x);
    const y = l.own(Ty()), p = l.own(Ay()), w = l.own(Hn([0, 1, 2, 3].map((Z) => _y(Lc([Z * 12, Z * 12 + 0.32], 0.035), pe)))), A = l.own(Ey()), M = l.own(Oy()), E = l.own(Je("notice", 0.86, 1.18, -0.75, ke(4.92, 1.62, -Hr, -Math.PI / 2))), S = l.own(Je("arrow", 1.76, 0.54, -2.2, new b.Matrix4())), O = l.own(Ny()), U = l.own(new b.MeshBasicMaterial({ color: 16777215 }));
    this.openShell = new b.Mesh(l.own(Lc([0, 12, ge.from, ge.to, 24, 36, 48], 0, ge)), l.wall), this.openShell.receiveShadow = !0, this.group.add(this.openShell);
    const J = l.own(new b.PlaneGeometry(10.4, 6.8).translate(0, 3.1, 0));
    this.caps = [0, Math.PI].map((Z) => {
      const F = new b.Mesh(J, l.wall);
      return F.rotation.y = Z, this.group.add(F), F;
    }), this.batches = Cy.map(({ slots: Z, detail: F }) => {
      const $ = (ut, wt, P = 1) => {
        const k = new b.InstancedMesh(ut, wt, Z.length * P);
        return k.receiveShadow = !0, k.matrixAutoUpdate = !1, k.boundingSphere = new b.Sphere(), this.group.add(k), k;
      }, Y = [$(c, l.road), $(m, l.kit), $(g, l.kit), $(y, l.lampGlass), $(p, l.sign), $(w, l.kit)];
      if (Y[0].layers.set(de.NO_REFLECT), Y[5].layers.set(de.NO_REFLECT), F) {
        const ut = $(x, l.kit);
        ut.layers.set(de.NO_REFLECT), Y.push(ut);
      }
      const nt = $(O, U);
      for (let ut = 0; ut < Z.length; ut++) nt.setColorAt(ut, hm.setRGB(0, 0, 0));
      return {
        slots: Z,
        meshes: Y,
        shell: $(o, l.wall),
        loop: [$(M, l.kit), $(E, l.sign)],
        arrows: $(S, l.sign, qo.length),
        signals: nt,
        blades: F ? $(A, l.fan, 2) : null
      };
    });
  }
  /** 只在跨越路段或配置改變時重排；新出現的一段永遠在濃霧後方。 */
  arrange(l, i) {
    const o = `${i.first}/${i.last}/${i.loopFrom}/${i.loopTo}/${i.code}`;
    if (l === this.center && o === this.layoutKey) return;
    this.center = l, this.layoutKey = o, this.openShell.visible = i.code >= l - Rr && i.code <= l + Rr, this.openShell.position.z = -i.code * gt;
    const c = [l + Rr + 1, l - Rr];
    this.caps.forEach((f, h) => {
      f.position.z = -c[h] * gt, f.visible = h === 0 ? c[0] <= i.last : c[1] > i.first;
    });
    for (const f of this.batches) {
      const h = [...f.meshes, f.shell, ...f.loop, f.arrows, f.signals, ...f.blades ? [f.blades] : []], m = f.slots.map((w) => l + w).filter((w) => w >= i.first && w <= i.last), g = m.filter((w) => w >= i.loopFrom && w < i.loopTo), x = m.filter((w) => w !== i.code), y = (w, A) => {
        w.count = A.length, w.visible = A.length > 0, A.forEach((M, E) => w.setMatrixAt(E, zy.makeTranslation(0, 0, -M * gt)));
      };
      for (const w of f.meshes) y(w, m);
      y(f.shell, x);
      for (const w of f.loop) y(w, g);
      y(f.signals, g), f.arrows.count = g.length * qo.length, f.arrows.visible = g.length > 0, g.forEach((w, A) => {
        const M = Ic(i.seed, w);
        qo.forEach(([E, S], O) => {
          const U = M.arrow === 1 == (E === -1);
          f.arrows.setMatrixAt(A * qo.length + O, fm.copy(ke(E * 4.915, 1.75, -w * gt - S, -E * Math.PI / 2, 0, U ? 0 : Math.PI)));
        });
      }), f.blades && (f.blades.count = m.length * 2, f.blades.visible = m.length > 0, m.forEach((w, A) => [1, -1].forEach((M, E) => f.blades.setMatrixAt(A * 2 + E, fm.makeTranslation(M * Oa.x, Oa.y, -w * gt - Oa.d + 1.05)))));
      const p = -(l + (f.slots[0] + f.slots[f.slots.length - 1]) / 2) * gt;
      for (const w of h)
        w.instanceMatrix.needsUpdate = !0, w.boundingSphere.center.set(0, dm.y, p + dm.z), w.boundingSphere.radius = f.slots.length * gt / 2 + 3;
    }
  }
  /** 各路段依自己的規則打出燈號 */
  blink(l, i, o) {
    for (const c of this.batches)
      c.slots.map((f) => this.center + f).filter((f) => f >= i.first && f <= i.last && f >= i.loopFrom && f < i.loopTo).forEach((f, h) => {
        const m = I3(Ic(i.seed, f), l) ? o : 0;
        c.signals.setColorAt(h, hm.setRGB(0.05 + m * 14, 0.03 + m * 6.4, 0.01 + m * 0.6));
      }), c.signals.instanceColor.needsUpdate = !0;
  }
}
function _y(r, l) {
  return new Ft().add(r, l).build();
}
const _r = { color: 8225413, rough: 0.45, metal: 0.85, wear: 0.8 }, _i = { color: 1908771, rough: 0.55, metal: 0.3, wear: 0.6 };
function Yc(r, l = 0) {
  r.moveTo(5 + l, 0), r.lineTo(5 + l, 1.6);
  for (let i = 1; i <= 32; i++) {
    const o = i / 32 * Math.PI;
    r.lineTo((5 + l) * Math.cos(o), 1.6 + (4.6 + l) * Math.sin(o));
  }
  r.lineTo(-5 - l, 0);
}
class Dy {
  group = new b.Group();
  sky;
  rain;
  rainMat;
  foliage;
  constructor(l) {
    const i = (B, Q) => {
      const K = new b.Mesh(l.own(B), Q);
      return K.receiveShadow = !0, this.group.add(K), K;
    }, o = new b.Shape([[-13, 0], [13, 0], [13, 7.6], [10.5, 8.8], [-10.5, 8.8], [-13, 7.6]].map(([B, Q]) => new b.Vector2(B, Q))), c = new b.Path();
    Yc(c), o.holes.push(c);
    const f = new b.ExtrudeGeometry(o, { depth: 0.9, bevelEnabled: !0, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }), h = f.getAttribute("uv");
    for (let B = 0; B < h.count; B++) h.setXY(B, h.getX(B) / 12, h.getY(B) / 9.14);
    i(f, l.wall);
    const m = new Ft(), g = new b.Shape();
    Yc(g, 0.42);
    const x = new b.Path();
    Yc(x, 0.02), g.holes.push(x), m.add(new b.ExtrudeGeometry(g, { depth: 0.24, bevelEnabled: !0, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), { color: 9209723, rough: 0.85, wear: 1 }, { at: [0, 0, 0.94] }), m.box(22, 0.3, 1.5, { color: 8354672, rough: 0.9, wear: 1 }, { at: [0, 8.9, 0.5] }, 0.05), m.box(6.4, 1.6, 0.14, _i, { at: [0, 7.5, 1.02] }, 0.04);
    for (const B of [1, -1]) {
      m.box(5, Ot, 70, { color: 7302244, rough: 0.9, wear: 1 }, { at: [B * (qn + 2.5), Ot / 2, 36.02] }, 0.03);
      const Q = [[0, 0.5], [0.045, 0.56], [0, 0.63], [0, 0.67], [0.045, 0.74], [0, 0.8]];
      for (let K = 0; K < Q.length - 1; K++) {
        const [at, it] = Q[K], [Et, ie] = Q[K + 1];
        m.slab(8e-3, Math.hypot(Et - at, ie - it) + 4e-3, 64, _r, { at: [B * (4.35 - (at + Et) / 2), (it + ie) / 2 + Ot, 34], rot: [0, 0, B * Math.atan2(Et - at, ie - it)] });
      }
      for (let K = 0; K < 32; K++) m.slab(0.09, 0.75, 0.07, _r, { at: [B * 4.42, 0.4 + Ot, 3 + K * 2] });
    }
    for (const B of [14, 40])
      m.cyl(0.055, 0.09, 7.4, _r, { at: [5.4, 3.7, B] }, 12), m.tube([[5.4, 7.2, B], [5.1, 7.8, B], [4.1, 8, B]], 0.04, _r), m.box(0.7, 0.1, 0.26, _i, { at: [3.8, 7.98, B] }, 0.03), m.box(0.5, 0.02, 0.18, { color: 16753226, rough: 0.4, emit: 7, wear: 0 }, { at: [3.8, 7.92, B] }, 6e-3);
    i(m.build(), l.kit).castShadow = !1, i(Hn([Je("tunnel", 6, 1.5, -0.55, ke(0, 7.5, 1.1), 0.5), Je("limit", 0.8, 0.8, -1, ke(5.9, 2.6, 1.05), 0.5)]), l.sign);
    const y = new b.PlaneGeometry(qn * 2 + 0.16, 72).rotateX(-Math.PI / 2).translate(0, 0, 36), p = y.getAttribute("uv"), w = y.getAttribute("position");
    for (let B = 0; B < p.count; B++) p.setXY(B, w.getX(B) / 4, w.getZ(B) / 4);
    i(y, l.road).layers.set(de.NO_REFLECT);
    const A = new b.PlaneGeometry(150, 120, 60, 48).rotateX(-Math.PI / 2), M = A.getAttribute("position"), E = new Float32Array(M.count * 3), S = new Float32Array(M.count * 4), O = jl(5), U = (B, Q) => {
      const K = Math.max(0, Math.abs(B) - 8.6), at = Math.max(0, 0.6 - Q), it = Math.min(1, at / 9), Et = K * 0.55 + Math.max(it * 9.6 + at * 0.42 - Math.max(0, 1 - it) * 4, 0);
      return Et + Math.sin(B * 0.31 + Q * 0.17) * Math.min(1.4, Et * 0.2) + Math.sin(B * 0.83 - Q * 0.6) * Math.min(0.6, Et * 0.1) - 0.35;
    };
    for (let B = 0; B < M.count; B++) {
      const Q = M.getX(B), K = M.getZ(B) + 10;
      M.setXYZ(B, Q, Math.abs(Q) < 12 && K < 0.5 && K > -9 ? Math.max(8.75, U(Q, K)) : U(Q, K), K);
      const at = 0.6 + O() * 0.5;
      E.set([0.055 * at, 0.085 * at, 0.035 * at], B * 3), S.set([0.95, 0, 0, 1], B * 4);
    }
    A.setAttribute("color", new b.BufferAttribute(E, 3)), A.setAttribute("aSurf", new b.BufferAttribute(S, 4));
    const J = A.getIndex().array, Z = [];
    for (let B = 0; B < J.length; B += 3)
      [J[B], J[B + 1], J[B + 2]].map((at) => [M.getX(at), M.getY(at), M.getZ(at)]).some(([at, , it]) => Math.abs(at) < 12.5 && it > -3.2 && it < 3) || Z.push(J[B], J[B + 1], J[B + 2]);
    A.setIndex(Z), A.computeVertexNormals(), i(A, l.kit), this.foliage = l.own(Ke(new b.MeshStandardMaterial({ color: 1911828, roughness: 0.95 }), l.field));
    const F = new b.IcosahedronGeometry(1, 3), $ = F.getAttribute("position"), Y = new b.Vector3();
    for (let B = 0; B < $.count; B++) {
      Y.fromBufferAttribute($, B);
      const Q = Math.sin(Y.x * 9 + Y.y * 5) * Math.sin(Y.y * 11 - Y.z * 6) * Math.sin(Y.z * 8 + Y.x * 4), K = Math.sin(Y.x * 23) * Math.sin(Y.y * 19) * Math.sin(Y.z * 21);
      Y.multiplyScalar(1 + Q * 0.24 + K * 0.12), $.setXYZ(B, Y.x, Y.y, Y.z);
    }
    F.computeVertexNormals();
    const nt = l.quality.id === "low" ? 90 : 190, ut = new b.InstancedMesh(l.own(F), this.foliage, nt), wt = new b.Matrix4(), P = new b.Quaternion();
    for (let B = 0; B < nt; B++) {
      const Q = B % 2 ? 1 : -1, K = B % 5 === 0, at = K ? (O() - 0.5) * 34 : Q * (11 + O() * 24), it = K ? -5 - O() * 14 : -2 + O() * 58, Et = 1.1 + O() * 2.1, ie = Math.max(K ? 9 : 0, U(at, it)) + Et * 0.5;
      wt.compose(Y.set(at, ie, it), P.setFromEuler(new b.Euler(O() * 3, O() * 6, 0)), new b.Vector3(Et, Et * (0.8 + O() * 0.6), Et)), ut.setMatrixAt(B, wt);
    }
    ut.frustumCulled = !1, this.group.add(ut), this.sky = l.own(
      new b.ShaderMaterial({
        side: b.BackSide,
        // 天空固定在最遠的深度、最後才畫：不會擋住隧道，被遮住的部分也不必計算
        depthWrite: !1,
        uniforms: { dawn: { value: 0 } },
        vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .999999; }",
        fragmentShader: `
          varying vec3 d; uniform float dawn;
          float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
          void main(){
            float y = max(d.y, 0.);
            vec2 q = d.xz / (y + .12) * 1.4;
            float c = n(q) * .5 + n(q * 2.1) * .3 + n(q * 4.3) * .2;
            vec3 night = mix(vec3(.012, .013, .02), vec3(.004, .005, .01), y) + vec3(.02, .014, .01) * smoothstep(.35, .8, c) * (1. - y);
            float sun = max(0., dot(normalize(d), normalize(vec3(.25, .1, 1.))));
            vec3 morning = mix(vec3(2.5, 1.7, 1.15), vec3(.55, .82, 1.25), smoothstep(0., .5, y));
            morning = mix(morning, vec3(1.9, 1.5, 1.35), smoothstep(.42, .75, c) * .7);
            morning += vec3(5., 3., 1.5) * pow(sun, 18.) + vec3(26., 18., 10.) * pow(sun, 700.);
            gl_FragColor = vec4(mix(night, morning, dawn), 1.);
          }`
      })
    );
    const k = new b.Mesh(l.own(new b.SphereGeometry(110, 32, 16)), this.sky);
    k.position.z = 20, k.renderOrder = 10, k.frustumCulled = !1, this.group.add(k);
    const V = l.quality.id === "low" ? 700 : 1600, I = new Float32Array(V * 6);
    for (let B = 0; B < V; B++) {
      const Q = (O() - 0.5) * 20, K = O() * 9, at = 1.6 + O() * 56, it = 0.22 + O() * 0.3;
      I.set([Q, K, at, Q + 0.02, K + it, at], B * 6);
    }
    const tt = l.own(new b.BufferGeometry());
    tt.setAttribute("position", new b.BufferAttribute(I, 3)), this.rainMat = l.own(new b.LineBasicMaterial({ color: 10465988, transparent: !0, opacity: 0.2, depthWrite: !1 })), this.rain = new b.LineSegments(tt, this.rainMat), this.rain.layers.set(de.NO_REFLECT), this.rain.frustumCulled = !1, this.group.add(this.rain);
  }
  /** 0 為雨夜，1 為清晨 */
  setDawn(l) {
    this.sky.uniforms.dawn.value = l, this.rain.visible = l < 0.05, this.foliage.color.setRGB(0.012 + l * 0.05, 0.025 + l * 0.085, 8e-3 + l * 0.025);
  }
  update(l) {
    if (!this.group.visible || !this.rain.visible) return;
    const i = this.rain.geometry.getAttribute("position"), o = i.array, c = 11 * l;
    for (let f = 1; f < o.length; f += 6)
      o[f] -= c, o[f + 3] -= c, o[f] < 0 && (o[f] += 9, o[f + 3] += 9);
    i.needsUpdate = !0;
  }
}
const Vc = 28, De = 4.24;
class Jr {
  group = new b.Group();
  hook = new b.Group();
  open = 0;
  shown = -1;
  slats;
  beacon;
  screen;
  static CONSOLE = { x: 4.42, y: 1.28, z: 2.1 };
  constructor(l) {
    const i = new Ft(), o = { color: 5988966, rough: 0.5, metal: 0.6, wear: 0.95 };
    for (const w of [1, -1])
      i.box(1.1, De + 0.3, 0.5, { color: 7170658, rough: 0.9, wear: 1 }, { at: [w * 4.5, (De + 0.3) / 2, 0] }, 0.03), i.box(0.12, De, 0.3, o, { at: [w * 3.92, De / 2, 0] }, 0.012), i.box(0.05, De - 0.1, 0.05, { color: 12095530, rough: 0.6, wear: 0.9 }, { at: [w * 3.84, De / 2, 0.16] }, 0.01);
    const c = new b.Shape();
    c.moveTo(5.02, De), c.lineTo(-5.02, De);
    for (let w = 0; w <= 24; w++) {
      const A = Math.PI - w / 24 * Math.PI, M = 1.6 + 4.62 * Math.sin(A);
      M > De && c.lineTo(5.02 * Math.cos(A), M);
    }
    i.add(new b.ExtrudeGeometry(c, { depth: 0.4, bevelEnabled: !1 }), { color: 7170658, rough: 0.9, wear: 1 }, { at: [0, 0, -0.2] }), i.add(new b.CylinderGeometry(0.3, 0.3, 7.9, 24), o, { at: [0, De + 0.34, 0.36], rot: [0, 0, Math.PI / 2] });
    for (const w of [-3.9, -1.3, 1.3, 3.9]) i.box(0.08, 0.76, 0.76, _i, { at: [w, De + 0.34, 0.36] }, 0.02);
    i.box(0.5, 0.34, 0.4, { color: 3103302, rough: 0.5, metal: 0.4, wear: 0.9 }, { at: [3.3, De + 0.4, 0.78] }, 0.03);
    const { x: f, z: h } = Jr.CONSOLE, m = { color: 7108463, rough: 0.45, metal: 0.4, wear: 0.9 };
    i.box(0.5, 0.72, 0.7, m, { at: [f + 0.12, Ot + 0.36, h] }, 0.025), i.box(0.58, 0.07, 0.86, m, { at: [f + 0.06, Ot + 0.84, h], rot: [0, 0, 0.5] }, 0.02), i.box(0.12, 0.62, 0.86, m, { at: [f + 0.36, Ot + 1.24, h] }, 0.02);
    for (let w = 0; w < 4; w++) {
      const A = h + 0.24 - w * 0.16;
      i.lathe([[0, 0.034], [0.034, 0.03], [0.042, 6e-3], [0.052, 0]], _i, { at: [f + 0, Ot + 0.85, A], rot: [0, 0, 0.5] }, 20), i.box(0.05, 0.012, 0.01, { color: 14209725, rough: 0.4, wear: 0.2 }, { at: [f - 0.018, Ot + 0.885, A], rot: [0, 0, 0.5] }, 3e-3);
    }
    i.sphere(0.034, { color: 11739162, rough: 0.3, wear: 0.3 }, { at: [f + 0.12, Ot + 0.94, h - 0.34] }), i.tube([[f + 0.3, Ot + 1.5, h - 0.32], [f + 0.2, Ot + 1.5, h - 0.32], [f + 0.17, Ot + 1.52, h - 0.32], [f + 0.17, Ot + 1.55, h - 0.32]], 7e-3, { color: 11569736, rough: 0.3, metal: 1, wear: 0.5 }), i.tube([[f + 0.4, Ot + 1.5, h], [f + 0.46, 3, h], [f + 0.3, 3.9, h - 0.4], [3.4, De + 0.3, 0.9]], 0.02, _i), i.cyl(0.05, 0.06, 0.08, _i, { at: [f + 0.36, Ot + 1.6, h + 0.3] });
    const g = new b.Mesh(l.own(i.build()), l.kit);
    g.receiveShadow = !0, this.group.add(g), this.group.add(new b.Mesh(l.own(Je("gate", 0.5, 0.24, 0.5, ke(f + 0.294, Ot + 1.44, h + 0.1, -Math.PI / 2), 0.4)), l.sign)), this.screen = hn(l, 256, 96, () => {
    });
    const x = new b.Mesh(l.own(new b.PlaneGeometry(0.44, 0.165)), l.own(new b.MeshBasicMaterial({ map: this.screen, color: new b.Color(2.4, 2.4, 2.4) })));
    x.position.set(f + 0.296, Ot + 1.2, h + 0.1), x.rotation.y = -Math.PI / 2, this.group.add(x), this.beacon = l.own(new b.MeshBasicMaterial());
    const y = new b.Mesh(l.own(new b.SphereGeometry(0.05, 16, 12)), this.beacon);
    y.position.set(f + 0.36, Ot + 1.67, h + 0.3), this.group.add(y), this.hook.position.set(f + 0.168, Ot + 1.455, h - 0.32), this.hook.rotation.y = -Math.PI / 2, this.group.add(this.hook);
    const p = new Ft().box(7.76, 0.148, 0.05, { color: 7963263, rough: 0.42, metal: 0.7, wear: 1 }, {}, 0.02).box(7.76, 0.03, 0.075, { color: 6252645, rough: 0.5, metal: 0.7, wear: 1 }, { at: [0, -0.068, 0] }, 0.012);
    this.slats = new b.InstancedMesh(l.own(p.build()), l.kit, Vc), this.slats.frustumCulled = !1, this.slats.castShadow = this.slats.receiveShadow = !0, this.group.add(this.slats), this.setTime("--:--", !1), this.update(0, 0);
  }
  setTime(l, i) {
    const c = this.screen.image.getContext("2d");
    c.fillStyle = "#0d0503", c.fillRect(0, 0, 256, 96), c.font = '700 76px "Consolas","Menlo",monospace', c.textAlign = "center", c.textBaseline = "middle", c.fillStyle = i ? "#5dff9a" : "#ff5a2a", c.fillText(l, 128, 52), this.screen.needsUpdate = !0;
  }
  update(l, i) {
    const o = this.open;
    this.shown < 0 && (this.shown = o), this.shown += Math.sign(o - this.shown) * Math.min(Math.abs(o - this.shown), i * 0.16);
    const c = De / Vc, f = new b.Matrix4();
    for (let m = 0; m < Vc; m++) {
      const g = (m + 0.5) * c + this.shown * De;
      this.slats.setMatrixAt(m, g < De + 0.06 ? f.makeTranslation(0, g, 0) : f.makeScale(0, 0, 0));
    }
    this.slats.instanceMatrix.needsUpdate = !0;
    const h = Math.sin(l * 6) > 0 ? 1 : 0.1;
    this.beacon.color.setRGB(o > 0 ? 0.2 : 6 * h, o > 0 ? 5 * h : 0.4 * h, 0.1);
  }
  get opened() {
    return Math.max(0, this.shown);
  }
}
const Ym = Ot, Ma = { color: 8225413, rough: 0.45, metal: 0.85, wear: 0.8 }, Sn = { color: 1842978, rough: 0.55, metal: 0.2, wear: 0.5 }, kn = { color: 9213072, rough: 0.5, metal: 0.35, wear: 0.85 }, mm = { color: 8003608, rough: 0.5, metal: 0.45, wear: 1 }, rt = {
  callBox: { x: 4.86, y: 1.5, d: 17.3 },
  sheet: { x: 4.93, y: 1.45, d: 16.35 },
  door: { x: 5, d: 21.1 },
  panel: { x: 10.9, y: 1.72, d: 27.7 },
  lookout: { x: 7.45, y: Ym, d: 26.5 },
  puddle: { x: 0.7, d: 12.4, rx: 2, rd: 2.9 },
  roomLight: { x: 10.9, y: 2.55, d: 25.4 }
}, Vm = [
  { x0: 4.6, x1: 8.2, d0: 20.2, d1: 22 },
  { x0: 6.7, x1: 8.2, d0: 20.2, d1: 27.2 },
  { x0: 8, x1: 8.8, d0: 25.35, d1: 26.25 },
  { x0: 8.6, x1: 13.2, d0: 23, d1: 27.4 }
], ky = [
  { x0: 12.1, x1: 13.4, d0: 22.9, d1: 25.9 },
  { x0: 8.5, x1: 9.3, d0: 22.8, d1: 23.7 }
], gm = ["light", "fan", "drain", "gate"];
function Bn(r, l, i, o, c, f) {
  const h = new b.BoxGeometry(l - r, o - i, f - c).toNonIndexed();
  h.translate((r + l) / 2, (i + o) / 2, -(c + f) / 2);
  const m = h.getAttribute("position"), g = h.getAttribute("normal"), x = h.getAttribute("uv");
  for (let y = 0; y < m.count; y++) {
    const p = Math.abs(g.getX(y)) > 0.5 ? m.getZ(y) : m.getX(y);
    x.setXY(y, p / 12 + 0.21, Math.abs(g.getY(y)) > 0.5 ? 0.6 + m.getZ(y) / 9.14 : m.getY(y) / 9.14);
  }
  return h;
}
function pm(r, l) {
  r.fillStyle = "#0a1712", r.fillRect(0, 0, 256, 192), r.strokeStyle = "#4fae86", r.lineWidth = 3;
  for (let c = 1; c < 7; c++) {
    const f = c * c * 3.4;
    r.strokeRect(256 / 2 - f, 192 / 2 - f * 0.62, f * 2, f * 1.24);
  }
  if (r.save(), l < 4) {
    const c = [1, 2.1, 4, 7.4][l];
    r.translate(256 / 2 + l * 7, 192 / 2 - 2 + l * 5), r.scale(c, c), r.fillStyle = "#7fe0b4", r.beginPath(), r.arc(0, -9, 5.4, 0, 7), r.fill(), r.beginPath(), r.roundRect(-6, -3, 12, 15, 3), r.fill(), r.fillRect(-4.6, 11, 3.8, 11), r.fillRect(0.8, 11, 3.8, 11), r.fillStyle = "#0a1712", l > 1 && r.fillRect(-6, 1.6, 12, 1.1);
  } else {
    r.fillStyle = "#050c09", r.fillRect(0, 0, 256, 192);
    const c = (f, h, m, g, x, y, p) => {
      r.save(), r.translate(f, h), r.rotate(x), r.scale(m, g);
      const w = r.createRadialGradient(0, 0, p, 0, 0, 1);
      w.addColorStop(0, `rgba(${y},1)`), w.addColorStop(1, `rgba(${y},0)`), r.fillStyle = w, r.fillRect(-1, -1, 2, 2), r.restore();
    };
    c(136, 122, 92, 132, 0.09, "104,168,138", 0.1), c(118, 140, 30, 58, 0.1, "150,214,182", 0), c(98, 98, 34, 30, 0.2, "2,8,5", 0.25), c(168, 104, 32, 33, -0.1, "2,8,5", 0.25), c(130, 178, 40, 17, 0.12, "3,10,7", 0.1), c(128, 22, 190, 58, 0.06, "3,9,6", 0.55), c(101, 100, 3.6, 3.6, 0, "190,255,225", 0.2), c(165, 107, 3, 3, 0, "190,255,225", 0.2), r.fillStyle = "rgba(127,224,180,.16)";
    for (const [f, h] of [[61, 5], [118, 3], [151, 8]]) r.fillRect(0, f, 256, h);
  }
  r.restore(), r.fillStyle = "#7fe0b4", r.font = "700 22px monospace", r.fillText("CAM 03  02:44", 14, 28), r.fillStyle = "rgba(0,0,0,.28)";
  for (let c = 0; c < 192; c += 4) r.fillRect(0, c, 256, 2);
}
class By {
  group = new b.Group();
  leaves = [];
  lid = new b.Group();
  levers = /* @__PURE__ */ new Map();
  lamps = /* @__PURE__ */ new Map();
  tube;
  beacon;
  fuseSlot = new b.Group();
  fuseShelf = new b.Group();
  sheetSpot = new b.Group();
  doorOpen = 0;
  lidOpen = 0;
  /** 防火門被撞擊的劇烈程度，會自行平息 */
  rattle = 0;
  shaken = 0;
  crt;
  feed = 0;
  constructor(l) {
    const i = (M, E, S = this.group) => {
      const O = new b.Mesh(l.own(M), E);
      return O.castShadow = O.receiveShadow = !0, S.add(O), O;
    }, o = Ym, c = o + 2.45, f = [
      Bn(5.02, 8.6, o, c, ge.from - 0.2, ge.from),
      Bn(5.02, 6.5, o, c, ge.to, ge.to + 0.2),
      Bn(6.3, 6.5, o, c, ge.to + 0.2, 27.6),
      Bn(6.3, 8.4, o, c, 27.4, 27.6),
      Bn(8.4, 8.6, o, c, ge.from, 25.15),
      Bn(8.4, 8.6, o, c, 26.45, 27.9),
      Bn(8.4, 8.6, o + 2.1, c, 25.15, 26.45),
      Bn(8.6, 13.6, o, c, 22.6, 22.8),
      Bn(8.6, 13.6, o, c, 27.8, 28),
      Bn(13.4, 13.6, o, c, 22.6, 28),
      Bn(5.02, 13.6, c, c + 0.15, ge.from - 0.2, 28)
    ];
    i(Hn(f), l.wall).castShadow = !1;
    const h = new Ft(), m = { color: 5986899, rough: 0.72, wear: 1 };
    h.slab(8.6, 0.06, 8.2, m, { at: [9.2, o - 0.03, -23.9] });
    for (const M of [ge.from + 0.06, ge.to - 0.06]) h.box(0.42, 2.45, 0.16, kn, { at: [5.08, o + 1.1, -M] }, 0.02);
    h.box(0.42, 0.2, 2.3, kn, { at: [5.08, ge.top - 0.02, -(ge.from + ge.to) / 2] }, 0.02);
    for (const M of [25.15, 26.45]) h.box(0.28, 2.12, 0.08, kn, { at: [8.5, o + 1.05, -M] });
    h.box(0.28, 0.08, 1.38, kn, { at: [8.5, o + 2.1, -25.8] });
    for (const M of [2.42, 2.54]) h.tube([[5.2, M, -20.12], [8.2, M, -20.12], [8.28, M, -20.3], [8.28, M, -24.9]], 0.022, Ma);
    h.box(0.8, 0.045, 2.1, { color: 7031340, rough: 0.5, wear: 0.9 }, { at: [12.95, o + 0.75, -24.2] }, 0.012);
    for (const M of [23.25, 25.15]) h.box(0.7, 0.73, 0.04, kn, { at: [12.95, o + 0.365, -M] });
    for (let M = 0; M < 3; M++)
      h.box(0.03, 0.21, 0.42, kn, { at: [12.58, o + 0.16 + M * 0.235, -23.55] }), h.box(0.02, 0.02, 0.14, Ma, { at: [12.555, o + 0.2 + M * 0.235, -23.55] }, 6e-3);
    h.lathe([[0, 0], [0.3, 0.01], [0.3, 0.035], [0.05, 0.06], [0.03, 0.1], [0.03, 0.42], [0, 0.42]], Sn, { at: [12, o, -24.5] }), h.box(0.46, 0.08, 0.46, { color: 3095348, rough: 0.8, wear: 0.9 }, { at: [12, o + 0.47, -24.5], rot: [0, 0.5, 0] }, 0.035), h.box(0.06, 0.44, 0.42, { color: 3095348, rough: 0.8, wear: 0.9 }, { at: [11.8, o + 0.82, -24.39], rot: [0, 0.5, 0.12] }, 0.028), h.box(0.4, 0.36, 0.44, { color: 10722180, rough: 0.55, wear: 0.9 }, { at: [13.1, o + 0.96, -24.5] }, 0.03), h.box(0.05, 0.31, 0.38, { color: 3683887, rough: 0.5, wear: 0.5 }, { at: [12.9, o + 0.97, -24.5] }, 0.02), h.lathe([[0, 0], [0.045, 0], [0.048, 0.02], [0.048, 0.2], [0.035, 0.225], [0.036, 0.27], [0, 0.275]], { color: 9248029, rough: 0.3, metal: 0.4, wear: 0.7 }, { at: [12.8, o + 0.775, -23.7] }), h.lathe([[0.03, 0], [0.036, 0.01], [0.04, 0.085], [0.036, 0.085], [0.032, 0.012]], { color: 14275780, rough: 0.3, wear: 0.6 }, { at: [12.72, o + 0.775, -23.9] }), h.box(0.05, 0.15, 0.06, Sn, { at: [12.85, o + 0.85, -25], rot: [0, 0.4, 0] }), h.cyl(5e-3, 4e-3, 0.14, Sn, { at: [12.86, o + 0.99, -25.02] }, 8), h.box(0.62, 1.86, 0.5, kn, { at: [8.95, o + 0.93, -23.1] }, 0.015);
    for (const M of [8.8, 9.1]) {
      h.box(0.28, 1.76, 0.02, kn, { at: [M, o + 0.93, -23.36] });
      for (let E = 0; E < 5; E++) h.slab(0.16, 8e-3, 6e-3, Sn, { at: [M, o + 1.55 + E * 0.03, -23.372] });
      h.box(0.015, 0.09, 0.03, Ma, { at: [M + 0.09, o + 0.95, -23.38] }, 5e-3);
    }
    const g = rt.panel;
    h.box(1.16, 1.3, 0.1, Sn, { at: [g.x, g.y, -27.76] }, 0.02);
    for (const M of [-1, 1]) h.box(0.04, 1.3, 0.2, kn, { at: [g.x + M * 0.58, g.y, -27.7] }, 0.01);
    for (const M of [-1, 1]) h.box(1.2, 0.04, 0.2, kn, { at: [g.x, g.y + M * 0.65, -27.7] }, 0.01);
    h.box(0.03, 1.26, 0.58, kn, { at: [g.x - 0.72, g.y, -27.42], rot: [0, 0.42, 0] }, 0.01);
    for (let M = 0; M < 5; M++) h.tube([[g.x - 0.4 + M * 0.2, g.y + 0.6, -27.7], [g.x - 0.4 + M * 0.2, g.y + 0.8, -27.68], [g.x - 0.3 + M * 0.15, 2.7, -27.7]], 0.014, { color: [9051156, 1907997, 13082919, 2574982, 1907997][M], rough: 0.6, wear: 0.4 }, void 0, 10);
    for (const M of [-1, 1])
      h.box(0.05, 0.03, 0.05, { color: 11569736, rough: 0.35, metal: 1, wear: 0.5 }, { at: [g.x, g.y + 0.42 + M * 0.05, -27.68] }, 6e-3), h.box(0.09, 0.02, 0.03, { color: 14275780, rough: 0.4, wear: 0.4 }, { at: [g.x, g.y + 0.42 + M * 0.085, -27.69] }, 5e-3);
    h.box(0.16, 0.06, 1.34, { color: 12829624, rough: 0.5, wear: 0.8 }, { at: [rt.roomLight.x, c - 0.04, -25.4] }), h.box(0.1, 0.05, 0.7, { color: 12829624, rough: 0.5, wear: 0.8 }, { at: [7.45, c - 0.03, -23.4] }), h.box(0.5, 0.05, 0.02, { color: 5914408, rough: 0.7, wear: 0.8 }, { at: [9.9, o + 1.75, -22.83] });
    const x = rt.callBox, y = { color: 11883023, rough: 0.42, metal: 0.2, wear: 0.9 };
    h.box(0.2, 0.78, 0.5, y, { at: [x.x + 0.03, x.y, -17.3] }, 0.03), h.box(0.34, 0.03, 0.6, y, { at: [x.x - 0.03, x.y + 0.43, -17.3], rot: [0, 0, 0.14] }, 0.01), h.box(0.02, 0.44, 0.42, Sn, { at: [x.x - 0.075, x.y + 0.1, -17.3] }, 8e-3), h.box(0.02, 0.17, 0.42, { color: 328965, rough: 1, wear: 0 }, { at: [x.x - 0.068, x.y - 0.24, -17.3] }, 4e-3);
    for (let M = 0; M < 4; M++)
      for (let E = 0; E < 3; E++) h.box(0.014, 0.034, 0.036, { color: 12172470, rough: 0.35, metal: 0.8, wear: 0.6 }, { at: [x.x - 0.09, x.y + 0.17 - M * 0.045, -17.3 - 0.03 - E * 0.048] }, 5e-3);
    h.box(0.05, 0.23, 0.055, Sn, { at: [x.x - 0.12, x.y + 0.09, -17.3 + 0.12] }, 0.018);
    for (const M of [-1, 1]) h.lathe([[0, 0], [0.034, 0], [0.036, 0.02], [0.028, 0.04], [0, 0.044]], Sn, { at: [x.x - 0.13, x.y + 0.09 + M * 0.1, -17.3 + 0.12], rot: [0, 0, -Math.PI / 2] });
    const p = [];
    for (let M = 0; M <= 70; M++) {
      const E = M / 70;
      p.push([x.x - 0.13 + Math.sin(M * 1.5) * 0.012, x.y - 0.03 - Math.sin(E * Math.PI) * 0.22, -17.3 + 0.12 + E * 0.1 + Math.cos(M * 1.5) * 0.012]);
    }
    h.tube(p, 34e-4, Sn, void 0, 150), h.box(0.05, 0.62, 0.62, Ma, { at: [4.86, 2.45, -17.3] }, 0.012), i(h.build(), l.kit), i(
      Hn([
        Je("phone", 0.58, 0.58, -1.4, ke(4.83, 2.45, -17.3, -Math.PI / 2)),
        Je("exit", 0.86, 0.31, 1.5, ke(4.86, 2.75, -21.1, -Math.PI / 2), 0.2),
        Je("exit", 0.7, 0.25, 1.5, ke(8.37, 2.24, -22.9, -Math.PI / 2), 0.2),
        Je("room", 0.5, 0.24, 0.12, ke(8.37, 2.25, -24.7, -Math.PI / 2), 0.5),
        Je("panel", 0.3, 0.3, 0, ke(g.x + 0.36, g.y + 0.42, -27.69), 0.6)
      ]),
      l.sign
    ), i(new b.BoxGeometry(0.06, 0.36, 0.92).translate(4.9, 2.75, -21.1), l.own(Ke(new b.MeshStandardMaterial({ color: 2106922, roughness: 0.6 }), l.field))), [ge.from + 0.14, ge.to - 0.14].forEach((M, E) => {
      const S = E === 0 ? -1 : 1, O = (ge.to - ge.from) / 2 - 0.15, U = new Ft();
      U.box(0.06, 2.14, O, mm, { at: [0, 1.08, S * O / 2] }, 0.012);
      for (const F of [0.12, 1.08, 2.04]) U.box(0.075, 0.07, O - 0.04, mm, { at: [0, F, S * O / 2] }, 0.01);
      for (const F of [0.12, 1.08, 2.04]) for (let $ = 0; $ < 6; $++) U.sphere(0.011, Ma, { at: [-0.038, F, S * (0.08 + $ * (O - 0.16) / 5)], scale: [0.6, 1, 1] });
      for (const F of [0.5, 1.7]) U.cyl(0.02, 0.02, 0.16, Ma, { at: [0, F, 0] }, 10);
      U.cyl(0.018, 0.018, O * 0.72, Ma, { at: [-0.085, 1, S * O / 2], rot: [Math.PI / 2, 0, 0] }, 12);
      for (const F of [0.18, 0.82]) U.box(0.08, 0.06, 0.05, Sn, { at: [-0.055, 1, S * O * F] });
      U.box(0.075, 0.34, 0.2, Sn, { at: [0, 1.6, S * O * 0.6] }, 0.02);
      const J = new b.Group();
      J.position.set(5.12, o, -M), i(U.build(), l.kit, J);
      const Z = i(new b.BoxGeometry(0.082, 0.26, 0.13).translate(0, 1.6, S * O * 0.6), l.own(Ke(new b.MeshStandardMaterial({ color: 791570, roughness: 0.08 }), l.field)), J);
      Z.castShadow = !1, E === 0 && i(Je("door", 0.3, 0.42, -0.5, ke(-0.035, 1.52, S * O * 0.24, -Math.PI / 2)), l.sign, J), this.leaves.push(J), this.group.add(J);
    }), this.lid.position.set(x.x - 0.085, x.y - 0.325, -17.3), i(new Ft().box(0.016, 0.17, 0.42, y, { at: [0, 0.085, 0] }, 6e-3).box(0.02, 0.02, 0.08, Ma, { at: [-0.014, 0.14, 0] }, 6e-3).build(), l.kit, this.lid), this.fuseShelf.position.set(x.x - 0.06, x.y - 0.3, -17.3), this.fuseShelf.rotation.set(0, 0, Math.PI / 2 - 0.2), this.sheetSpot.position.set(rt.sheet.x, rt.sheet.y, -16.35), this.sheetSpot.rotation.set(0, -Math.PI / 2, 0.09, "YXZ"), i(new Ft().box(0.24, 0.03, 0.02, Ma, { at: [0, 0.145, -0.012] }).build(), l.kit, this.sheetSpot), this.beacon = l.own(new b.MeshBasicMaterial()), i(new b.SphereGeometry(0.032, 16, 12).translate(x.x - 0.06, x.y + 0.35, -17.3 - 0.17), this.beacon).castShadow = !1, this.group.add(this.lid, this.fuseShelf, this.sheetSpot, this.fuseSlot), this.fuseSlot.position.set(g.x, g.y + 0.42, -27.665), gm.forEach((M, E) => {
      const S = g.x - 0.39 + E * 0.26, O = new Ft().box(0.17, 0.34, 0.07, { color: 2763822, rough: 0.45, wear: 0.5 }, { at: [S, g.y - 0.02, -27.68] }, 0.012).box(0.06, 0.18, 0.02, { color: 657930, rough: 0.8, wear: 0 }, { at: [S, g.y - 0.02, -27.642] }, 6e-3);
      i(O.build(), l.kit);
      const U = new b.Group();
      U.position.set(S, g.y - 0.02, -27.655), i(new Ft().box(0.05, 0.035, 0.1, { color: M === "gate" ? 11739160 : 14276298, rough: 0.35, wear: 0.4 }, { at: [0, 0, 0.05] }, 0.012).build(), l.kit, U), this.group.add(U), this.levers.set(M, U);
      const J = l.own(new b.MeshBasicMaterial());
      i(new b.SphereGeometry(0.018, 14, 10).translate(S, g.y + 0.2, -27.64), J).castShadow = !1, this.lamps.set(M, J);
      const Z = hn(l, 128, 64, (F, $, Y) => {
        F.fillStyle = "#e6e1d0", F.fillRect(0, 0, $, Y), F.fillStyle = "#1d1d1d", F.font = '700 40px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif', F.textAlign = "center", F.textBaseline = "middle", F.fillText(sf[M], $ / 2, Y / 2 + 2);
      });
      i(new b.PlaneGeometry(0.16, 0.08).translate(S, g.y - 0.26, -27.7), Gn(l, Z)).castShadow = !1;
    }), this.tube = l.own(new b.MeshBasicMaterial());
    const w = [-0.045, 0.045].map((M) => new b.CapsuleGeometry(0.014, 1.18, 6, 12).rotateX(Math.PI / 2).translate(rt.roomLight.x + M, c - 0.09, -25.4));
    w.push(new b.CapsuleGeometry(0.014, 0.58, 6, 12).rotateX(Math.PI / 2).translate(7.45, c - 0.075, -23.4)), i(Hn(w), this.tube).castShadow = !1, this.crt = hn(l, 256, 192, (M) => pm(M, 0)), i(new b.PlaneGeometry(0.33, 0.26, 6, 6).rotateY(-Math.PI / 2).translate(12.872, o + 0.975, -24.5), Gn(l, this.crt, 1.4, 0.15)).castShadow = !1;
    const A = hn(l, 256, 256, (M) => {
      M.fillStyle = "#e4dfcd", M.fillRect(0, 0, 256, 256), M.translate(128, 128), M.strokeStyle = "#1d1b18";
      for (let E = 0; E < 12; E++)
        M.lineWidth = E % 3 ? 4 : 9, M.beginPath(), M.moveTo(0, -112), M.lineTo(0, -92), M.stroke(), M.rotate(Math.PI / 6);
      M.lineCap = "round";
      for (const [E, S, O] of [[(2 + 44 / 60) / 12, 54, 12], [44 / 60, 86, 7]])
        M.save(), M.rotate(E * Math.PI * 2), M.lineWidth = O, M.beginPath(), M.moveTo(0, 12), M.lineTo(0, -S), M.stroke(), M.restore();
    });
    i(new b.CircleGeometry(0.16, 36).translate(9.4, o + 1.95, -27.765), Gn(l, A)).castShadow = !1, i(new Ft().torus(0.165, 0.016, Sn, { at: [9.4, o + 1.95, -27.765] }).build(), l.kit), this.setLight(0), this.setBreakers([]), this.setBeacon("red", 0);
  }
  /** 監視器裡的人影有多近：0 在遠處，4 整張臉貼著鏡頭 */
  setFeed(l) {
    l !== this.feed && (this.feed = l, pm(this.crt.image.getContext("2d"), l), this.crt.needsUpdate = !0);
  }
  setLight(l) {
    this.tube.color.setRGB(0.1 + l * 5.4, 0.11 + l * 6.2, 0.11 + l * 6.4);
  }
  setBeacon(l, i) {
    const o = l === "green" || Math.sin(i * 5) > 0 ? 1 : 0.12;
    this.beacon.color.setRGB(l === "red" ? 7 * o : 0.1, l === "green" ? 5 : 0.1, 0.12);
  }
  setBreakers(l) {
    for (const i of gm) this.lamps.get(i).color.set(0).setRGB(l.includes(i) ? 0.1 : 1.6, l.includes(i) ? 4 : 0.08, 0.08);
  }
  update(l, i) {
    const o = 1 - Math.exp(-3.2 * l);
    this.leaves.forEach((f, h) => f.rotation.y += ((h === 0 ? 1 : -1) * this.doorOpen * 1.62 - f.rotation.y) * o), this.shaken += l, this.rattle *= Math.exp(-7 * l);
    const c = this.rattle > 0.01 ? Math.abs(Math.sin(this.shaken * 46)) * this.rattle * 0.035 : 0;
    this.leaves.forEach((f) => f.position.x = 5.12 - c), this.lid.rotation.z += (this.lidOpen * 1.9 - this.lid.rotation.z) * o;
    for (const [f, h] of this.levers) h.rotation.x += ((i.includes(f) ? -0.62 : 0.62) - h.rotation.x) * (1 - Math.exp(-18 * l));
  }
}
const jy = 14.5, Xm = 366, $c = 400, Dr = { left: -3.1, right: 3.15 }, Ur = (r) => ({ x: 1.7, d: r, speed: 0, lean: 0, heading: 0, throttle: 0 });
function Uy(r, l, i) {
  const o = r.d >= Xm;
  if (r.throttle = $t(r.throttle, o ? 0 : l.throttle, 5, i), o) {
    const f = Math.max(0, $c - r.d), h = Math.max(f > 0.02 ? 0.7 : 0, r.speed - r.speed * r.speed / (2 * Math.max(0.4, f)) * i);
    r.speed = f <= 0.02 ? 0 : h;
  } else {
    const f = 4.1 * r.throttle * (1 - r.speed / jy);
    r.speed = Math.max(0, r.speed + (f - 0.45 * Math.min(1, r.speed) * (1 - r.throttle) - 7.5 * l.brake) * i);
  }
  const c = Math.min(1, r.speed / 7);
  r.lean = $t(r.lean, l.turn * 0.34 * c, 3.6, i), r.heading = $t(r.heading, r.lean * 0.42, 5, i), r.x += Math.sin(r.heading) * r.speed * i, (r.x < Dr.left || r.x > Dr.right) && (r.x = Math.min(Dr.right, Math.max(Dr.left, r.x)), r.heading = $t(r.heading, 0, 12, i), r.lean = $t(r.lean, 0, 6, i)), r.d = Math.min($c, r.d + Math.cos(r.heading) * r.speed * i);
}
class Gy {
  constructor(l) {
    this.g = l;
  }
  drip = 1;
  beat = 1;
  breath = 5;
  tick = 0;
  cold = 1;
  update(l) {
    const i = this.g, o = i.sound, c = i.world, f = c.camera.position, h = { x: f.x, y: f.y, d: -f.z };
    o.listen(h, i.viewYaw, i.viewPitch);
    const m = ne((24 - h.d) / 46);
    o.setLoop("air", 0.1 + (1 - m) * 0.2), o.setLoop("rain", c.dawn > 0.1 ? 0 : m * 0.2 + (h.d < 60 ? 0.012 : 0));
    const g = i.ride, x = i.riding && i.engineOn;
    o.setLoop("engine", x ? 0.16 + g.throttle * 0.15 : 0, void 0, 0.75 + g.speed / 14.5 * 1.9 + g.throttle * 0.25, 320 + g.throttle * 900 + g.speed * 40);
    const y = ne(c.fan), p = Math.floor(h.d / 48) * 48, w = h.d - p, A = y > 0.1 ? p + Oa.d + (w - Oa.d > 24 ? 48 : w - Oa.d < -24 ? -48 : 0) : h.d + 62;
    o.setLoop("fan", h.d < 10 ? 0 : 0.42 + y * 0.5, { x: 0, y: Oa.y, d: A }, 0.8 + y * 0.3, 170 + y * 380);
    const M = i.lights.coldLevel, E = c.codeD + 18;
    if (M > 0 && Math.abs(E - h.d) < 40)
      o.setLoop("tube", 0.13 * M, { x: On, y: Un, d: E }), M < 0.5 && this.cold >= 0.5 && o.play("crackle", 0.55, { x: On, y: Un, d: E });
    else {
      const S = Math.round((h.d - 3) / 6), O = i.lights.at(S)[0];
      o.setLoop("tube", O > 0.05 ? 0.05 * O : 0, { x: S % 2 ? -On : On, y: Un, d: S * 6 + 3 });
    }
    if (this.cold = M, (this.drip -= l) < 0 && h.d > 6 && (this.drip = 0.7 + Math.random() * 3.2, o.play("drip", 0.25 + Math.random() * 0.3, { x: (Math.random() - 0.5) * 8, y: 0.1, d: h.d + (Math.random() - 0.5) * 26 }, { rate: 0.75 + Math.random() * 0.6, send: 0.9 })), i.hazard) {
      const S = Math.floor(i.time / 0.42) % 2;
      S !== this.tick && (this.tick = S, o.play("tick", 0.5, { x: i.scooterAt.x, y: 0.9, d: i.scooterAt.d + 0.4 }, { rate: S ? 1 : 0.8, send: 0.35 }));
    }
    (this.beat -= l) < 0 && (this.beat = o.heartbeat(i.tension, i.gentle)), (this.breath -= l) < 0 && (this.breath = 5 + Math.random() * 5, i.tension > 62 && !i.gentle && !i.riding && o.play("breath", 0.4, { x: h.x + Math.sin(i.viewYaw) * 1.4, y: 1.55, d: h.d - Math.cos(i.viewYaw) * 1.4 }, { send: 0.12 }));
  }
  /** 自己的腳步，加上身後慢半拍的那一組 */
  step(l) {
    const i = this.g, o = i.walker, c = Math.abs(o.x - rt.puddle.x) < 2 && Math.abs(o.d - i.world.codeD - rt.puddle.d) < 2.9;
    i.sound.play("step", l ? 0.6 : 0.42, { x: o.x, y: 0.05, d: o.d }, { rate: 0.92 + Math.random() * 0.16, send: 0.45 }), c && i.sound.play("drip", 0.35, { x: o.x, y: 0.05, d: o.d }, { rate: 0.55 });
    const f = i.state.phase;
    if (f === "breakdown" || f === "ride") return;
    const h = i.gentle ? 0.12 : 0.18 + i.tension / 100 * 0.35, m = { x: o.x + Math.sin(o.body) * 4.5, y: 0.05, d: o.d - Math.cos(o.body) * 4.5 };
    i.sound.play("step", h, m, { rate: 0.8, delay: 0.24 + Math.random() * 0.05, send: 0.9, cut: 1500 });
  }
}
const Ui = (r, l, i) => Math.sqrt(r * r + l * l + i * i), qy = (r, l) => (i, o, c) => Ui(i - r[0], o - r[1], c - r[2]) - l;
function Yt(r, l) {
  const [i, o, c] = l;
  return (f, h, m) => {
    const g = f - r[0], x = h - r[1], y = m - r[2], p = Ui(g / i, x / o, y / c), w = Ui(g / (i * i), x / (o * o), y / (c * c));
    return w < 1e-9 ? -Math.min(i, o, c) : p * (p - 1) / w;
  };
}
function Lt(r, l, i, o) {
  const [c, f, h] = r, m = l[0] - c, g = l[1] - f, x = l[2] - h, y = m * m + g * g + x * x || 1e-9;
  return (p, w, A) => {
    const M = p - c, E = w - f, S = A - h;
    let O = (M * m + E * g + S * x) / y;
    return O = O < 0 ? 0 : O > 1 ? 1 : O, Ui(M - m * O, E - g * O, S - x * O) - (i + (o - i) * O);
  };
}
function Fr(r, l, i = 0.02, o = 0) {
  const c = Math.cos(o), f = Math.sin(o), h = l[0] - i, m = l[1] - i, g = l[2] - i;
  return (x, y, p) => {
    const w = y - r[1], A = p - r[2], M = Math.abs(x - r[0]) - h, E = Math.abs(w * c + A * f) - m, S = Math.abs(A * c - w * f) - g;
    return Ui(Math.max(M, 0), Math.max(E, 0), Math.max(S, 0)) + Math.min(Math.max(M, E, S), 0) - i;
  };
}
const ye = (r, l, i) => {
  const o = Math.max(i - Math.abs(r - l), 0) / i;
  return Math.min(r, l) - o * o * i * 0.25;
}, Xt = (r, l, i) => -ye(-r, -l, i), Re = (r, ...l) => (i, o, c) => {
  let f = l[0](i, o, c);
  for (let h = 1; h < l.length; h++) f = ye(f, l[h](i, o, c), r);
  return f;
}, Pc = (r, l, i = 4e-3) => (o, c, f) => Xt(r(o, c, f), -l(o, c, f), i), Hy = (r, l, i = 4e-3) => (o, c, f) => Xt(r(o, c, f), l(o, c, f), i), En = (r) => (l, i, o) => r(Math.abs(l), i, o), fn = 6;
function Zm(r, l, i) {
  const { min: o, max: c } = l, f = [0, 1, 2].map((P) => Math.ceil((c[P] - o[P]) / i / fn) * fn), [h, m, g] = f, x = h + 1, y = m + 1, p = x, w = x * y, A = new Float32Array(w * (g + 1)).fill(1), M = [], E = fn / 2 * i * Math.sqrt(3) * 1.6 + i;
  for (let P = 0; P < g; P += fn)
    for (let k = 0; k < m; k += fn)
      for (let V = 0; V < h; V += fn) {
        const I = fn / 2, tt = r(o[0] + (V + I) * i, o[1] + (k + I) * i, o[2] + (P + I) * i), B = Math.abs(tt) < E;
        if (B) M.push(V, k, P);
        else if (tt > 0) continue;
        for (let Q = P; Q <= P + fn; Q++)
          for (let K = k; K <= k + fn; K++) {
            let at = V + K * p + Q * w;
            for (let it = V; it <= V + fn; it++, at++)
              B ? A[at] = r(o[0] + it * i, o[1] + K * i, o[2] + Q * i) : A[at] === 1 && (A[at] = -1);
          }
      }
  const S = new Int32Array(A.length).fill(-1), O = [], U = [0, 1, p, p + 1, w, w + 1, w + p, w + p + 1], J = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7], Z = (P) => {
    for (let k = 0; k < M.length; k += 3)
      for (let V = M[k + 2]; V < M[k + 2] + fn; V++)
        for (let I = M[k + 1]; I < M[k + 1] + fn; I++)
          for (let tt = M[k]; tt < M[k] + fn; tt++) P(tt, I, V, tt + I * p + V * w);
  };
  Z((P, k, V, I) => {
    let tt = 0;
    for (let it = 0; it < 8; it++) A[I + U[it]] < 0 && (tt |= 1 << it);
    if (tt === 0 || tt === 255) return;
    let B = 0, Q = 0, K = 0, at = 0;
    for (let it = 0; it < 24; it += 2) {
      const Et = J[it], ie = J[it + 1];
      if ((tt >> Et & 1) === (tt >> ie & 1)) continue;
      const Yn = A[I + U[Et]], C = A[I + U[ie]], X = Yn / (Yn - C);
      B += (Et & 1) + ((ie & 1) - (Et & 1)) * X, Q += (Et >> 1 & 1) + ((ie >> 1 & 1) - (Et >> 1 & 1)) * X, K += (Et >> 2) + ((ie >> 2) - (Et >> 2)) * X, at++;
    }
    S[I] = O.length / 3, O.push(o[0] + (P + B / at) * i, o[1] + (k + Q / at) * i, o[2] + (V + K / at) * i);
  });
  const F = [], $ = (P, k, V, I, tt) => {
    P < 0 || k < 0 || V < 0 || I < 0 || (tt ? F.push(P, V, k, k, V, I) : F.push(P, k, V, k, I, V));
  };
  Z((P, k, V, I) => {
    const tt = A[I] < 0;
    k > 0 && V > 0 && tt !== A[I + 1] < 0 && $(S[I - p - w], S[I - w], S[I - p], S[I], !tt), P > 0 && V > 0 && tt !== A[I + p] < 0 && $(S[I - 1 - w], S[I - w], S[I - 1], S[I], tt), P > 0 && k > 0 && tt !== A[I + w] < 0 && $(S[I - 1 - p], S[I - p], S[I - 1], S[I], !tt);
  });
  const Y = new Float32Array(O), nt = new Float32Array(O.length), ut = i * 0.6;
  for (let P = 0; P < O.length; P += 3) {
    const k = O[P], V = O[P + 1], I = O[P + 2], tt = r(k + ut, V, I) - r(k - ut, V, I), B = r(k, V + ut, I) - r(k, V - ut, I), Q = r(k, V, I + ut) - r(k, V, I - ut), K = Ui(tt, B, Q) || 1;
    nt[P] = tt / K, nt[P + 1] = B / K, nt[P + 2] = Q / K;
    const at = Math.max(-i, Math.min(i, r(k, V, I)));
    Y[P] -= nt[P] * at * 0.8, Y[P + 1] -= nt[P + 1] * at * 0.8, Y[P + 2] -= nt[P + 2] * at * 0.8;
  }
  const wt = new b.BufferGeometry();
  return wt.setAttribute("position", new b.BufferAttribute(Y, 3)), wt.setAttribute("normal", new b.BufferAttribute(nt, 3)), wt.setIndex(F), wt;
}
class Ly {
  constructor(l, i, o) {
    this.halfW = i, this.halfH = o, this.target = l.own(new b.WebGLRenderTarget(l.quality.mirror, Math.round(l.quality.mirror * o / i), { type: b.HalfFloatType })), this.camera.matrixAutoUpdate = !1;
    for (const f of [de.HEAD, de.MIRROR_ONLY, de.NO_REFLECT]) this.camera.layers.enable(f);
    const c = l.own(
      new b.ShaderMaterial({
        uniforms: { map: { value: this.target.texture }, dirt: l.field.uniforms.uGrunge },
        vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: `varying vec2 v; uniform sampler2D map, dirt;
          void main(){
            vec3 g = texture2D(dirt, v * .8).rgb;
            vec2 q = vec2(1. - v.x, v.y);
            vec2 c = fract(v * vec2(9., 6.)) - .5; vec2 id = floor(v * vec2(9., 6.));
            float h = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5);
            vec2 o = c - (vec2(h, fract(h * 9.7)) - .5) * .5;
            float drop = step(.62, h) * smoothstep(.13, .05, length(o * vec2(1., .75)));
            vec3 col = texture2D(map, q - o * drop * .9).rgb;
            float edge = smoothstep(.5, .43, length(v - .5));
            gl_FragColor = vec4(col * (.92 - g.r * .16) * mix(.25, 1., edge) + vec3(.012, .014, .016) * g.g, 1.);
          }`
      })
    );
    this.surface = new b.Mesh(l.own(new b.CircleGeometry(0.5, 40)), c), this.surface.scale.set(i * 2, o * 2, 1);
  }
  surface;
  target;
  camera = new b.PerspectiveCamera();
  /** 凸面鏡：視野比平面鏡寬 */
  convex = 1.9;
  setResolution(l) {
    this.target.width !== l && this.target.setSize(l, Math.round(l * this.halfH / this.halfW));
  }
  /** 眼睛在鏡子背面時不更新，回傳是否有繪製 */
  render(l, i, o) {
    const c = this.surface.matrixWorld, f = new b.Vector3().setFromMatrixPosition(c), h = new b.Vector3().setFromMatrixColumn(c, 0).normalize(), m = new b.Vector3().setFromMatrixColumn(c, 1).normalize(), g = new b.Vector3().crossVectors(h, m), x = new b.Vector3().setFromMatrixPosition(o.matrixWorld), y = x.clone().sub(f).dot(g);
    if (y < 0.03 || x.distanceTo(f) > 5) return !1;
    const p = x.addScaledVector(g, -2 * y), w = f.clone().sub(p), A = -w.dot(h), M = w.dot(m), E = this.halfW * this.convex, S = this.halfH * this.convex, O = this.camera;
    O.matrix.makeBasis(h.clone().negate(), m, g.clone().negate()).setPosition(p), O.updateMatrixWorld(!0), O.projectionMatrix.makePerspective(A - E, A + E, M + S, M - S, y, 170), O.projectionMatrixInverse.copy(O.projectionMatrix).invert();
    const U = this.surface.visible;
    return this.surface.visible = !1, l.setRenderTarget(this.target), l.render(i, O), this.surface.visible = U, !0;
  }
}
const jo = { color: 921103, rough: 0.88, wear: 0.7 }, Tn = { color: 1381912, rough: 0.52, wear: 0.6 }, jn = { color: 12172479, rough: 0.18, metal: 1, wear: 0.55 }, al = { color: 7238261, rough: 0.48, metal: 0.85, wear: 0.9 }, ia = 0.232, Vo = -0.63, Qm = 0.6, Lr = new b.Vector3(0, 0.84, -0.4), ol = { x: 0.292, y: 0.165, z: 0.045 }, Km = {
  hips: new b.Vector3(0, 0.885, 0.3),
  gripR: Lr.clone().add(new b.Vector3(ol.x, ol.y, ol.z)),
  gripL: Lr.clone().add(new b.Vector3(-0.292, ol.y, ol.z)),
  footR: new b.Vector3(0.135, 0.408, -0.1),
  footL: new b.Vector3(-0.135, 0.408, -0.1)
}, Xo = new b.Vector3(0, 1.55, 0.17), Yy = new b.Vector3(0, 0.7, 0.36);
new b.Vector3(-0.31, 1.235, -0.4);
const Vy = Hy(
  Fr([0, 0.62, -0.385], [0.235, 0.345, 0.05], 0.045, -0.3),
  (r, l, i) => {
    const o = 0.235 - 0.08 * Math.max(0, (0.6 - l) / 0.3) ** 2 - 0.09 * Math.max(0, (l - 0.78) / 0.15) ** 2;
    return Math.max(Math.abs(r) - o, -(i + 0.52 + r * r * 1.6 - (l - 0.62) * 0.18));
  },
  0.03
), Xy = Re(0.06, Yt([0, 0.8, -0.455], [0.1, 0.13, 0.055]), Lt([0, 0.5, -0.45], [0, 0.72, -0.47], 0.055, 0.07)), Zy = Fr([0, 0.305, -0.13], [0.185, 0.05, 0.27], 0.035), Qy = Re(0.08, Yt([0, 0.55, 0.3], [0.165, 0.19, 0.27]), Yt([0, 0.62, 0.56], [0.15, 0.13, 0.27]), Lt([0, 0.69, 0.72], [0, 0.735, 0.9], 0.08, 0.045)), Ho = Fr([0, 0.72, 0.37], [0.112, 0.15, 0.2], 0.03), Ky = (r, l, i) => Math.max(Math.hypot(l - ia, i - Qm) - 0.295, Math.abs(r) - 0.09), Jy = (r, l, i) => 35e-4 * Math.exp(-(((l - 0.545 - (i - 0.3) * 0.16) / 4e-3) ** 2)) * (i > 0.06 && Math.abs(r) > 0.05 ? 1 : 0), Fy = (() => {
  const r = Re(0.045, Vy, Zy, Xy), l = Re(0.05, r, Qy), i = Pc(Pc(l, Ho, 0.01), Ky, 0.02), o = En(Fr([0.16, 0.45, 0.36], [0.03, 6e-3, 0.07], 4e-3, 0.25));
  return (c, f, h) => Xt(i(c, f, h) + Jy(c, f, h), -o(c, f, h), 4e-3);
})(), Iy = (() => {
  const r = Re(0.07, Yt([0, 0.775, 0.24], [0.135, 0.055, 0.2]), Yt([0, 0.8, 0.56], [0.125, 0.055, 0.21]), Yt([0, 0.79, 0.4], [0.13, 0.05, 0.2]));
  return (l, i, o) => Xt(r(l, i, o) - 16e-4 * Math.sin(o * 130) * (i > 0.8 ? 1 : 0), 0.752 + Math.max(0, o - 0.35) * 0.05 - i, 0.014);
})(), Wy = /* @__PURE__ */ (() => {
  const r = (l, i, o) => {
    const c = Math.hypot(i - ia, o - Vo) - (ia + 0.035);
    return Math.hypot(c * 0.9, Math.max(0, Math.abs(l) - 0.028)) - 0.03;
  };
  return (l, i, o) => Xt(Xt(r(l, i, o), -(Math.hypot(i - ia, o - Vo) - (ia + 0.022)), 6e-3), 0.2 - i + (o - Vo) * 0.35, 0.02);
})(), $y = Re(0.05, Yt([0, 0.972, -0.44], [0.115, 0.055, 0.088]), Lt([-0.17, 0.995, -0.38], [0.17, 0.995, -0.38], 0.034, 0.034), Yt([0, 0.93, -0.38], [0.08, 0.075, 0.05]));
class Py {
  root = new b.Group();
  /** 隨側傾旋轉的車身 */
  body = new b.Group();
  steer = new b.Group();
  mirrors;
  trunk = new b.Group();
  seat = new b.Group();
  wheels = [];
  lens;
  tail;
  blinkers;
  dash;
  dashMat;
  dashKey = "";
  turn = 0;
  seatOpen = 0;
  /** 平安符掛點 */
  charm = new b.Group();
  constructor(l) {
    this.root.add(this.body);
    const i = (S, O, U = this.body) => {
      const J = new b.Mesh(l.own(S), O);
      return J.castShadow = J.receiveShadow = !0, U.add(J), J;
    }, o = 0.0175 * (l.quality.voxel / 0.0125), c = (S, O, U, J, Z = o) => new Ft().add(Zm(S, { min: U, max: J }, Z), O).build(), f = { color: 1919558, rough: 0.34, wear: 0.72 };
    i(c(Fy, f, [-0.27, 0.23, -0.6], [0.27, 1, 0.98]), l.gloss), i(c((S, O, U) => Ho(S, O, U) < 0 ? Math.max(Ho(S, O, U), -Ho(S, O, U) - 8e-3, O - 0.752) : Ho(S, O, U), Tn, [-0.13, 0.55, 0.15], [0.13, 0.78, 0.59], o * 0.75), l.kit), this.steer.position.copy(Lr), this.body.add(this.steer);
    const h = new b.Group();
    h.position.copy(Lr).negate(), this.steer.add(h), i(c($y, f, [-0.24, 0.82, -0.56], [0.24, 1.09, -0.3], o * 0.8), l.gloss, h), i(c(Wy, f, [-0.08, 0.1, -0.93], [0.08, 0.53, -0.33], o * 0.75), l.gloss, h);
    const m = new Ft();
    for (const S of [1, -1]) {
      m.tube([[S * 0.062, 0.24, Vo], [S * 0.062, 0.5, -0.545], [S * 0.045, 0.66, -0.49]], 0.017, jn), m.cyl(0.026, 0.026, 0.16, Tn, { at: [S * 0.062, 0.32, -0.602], rot: [0.31, 0, 0] }), m.cyl(0.0165, 0.0165, 0.13, jo, { at: [S * ol.x, 1.005, -0.355], rot: [0, 0, Math.PI / 2] });
      for (let O = 0; O < 9; O++) m.torus(0.0168, 16e-4, jo, { at: [S * (ol.x - 0.056 + O * 0.014), 1.005, -0.355], rot: [0, Math.PI / 2, 0] }, 14);
      m.cyl(0.021, 0.018, 0.016, jn, { at: [S * (ol.x + 0.072), 1.005, -0.355], rot: [0, 0, Math.PI / 2] }), m.box(0.055, 0.04, 0.045, Tn, { at: [S * 0.205, 1.005, -0.362] }), m.tube([[S * 0.215, 0.995, -0.395], [S * 0.27, 0.992, -0.43], [S * 0.35, 0.99, -0.422]], 55e-4, jn), m.tube([[S * 0.2, 1.02, -0.37], [S * 0.215, 1.1, -0.38], [S * 0.27, 1.19, -0.4], [S * 0.305, 1.222, -0.41]], 52e-4, jn), m.box(0.03, 0.03, 0.03, Tn, { at: [S * 0.2, 1.025, -0.37] });
    }
    m.box(0.02, 8e-3, 0.014, { color: 11740698, rough: 0.4, wear: 0.3 }, { at: [0.205, 1.03, -0.352] }, 3e-3), m.box(0.018, 8e-3, 0.014, { color: 13152794, rough: 0.4, wear: 0.3 }, { at: [-0.205, 1.03, -0.352] }, 3e-3), m.box(0.19, 0.1, 0.03, Tn, { at: [0, 1.058, -0.392], rot: [-0.95, 0, 0] }, 0.02), m.lathe([[0.062, 0], [0.072, 6e-3], [0.072, 0.022], [0.06, 0.028]], jn, { at: [0, 0.99, -0.525], rot: [-Math.PI / 2, 0, 0] }), i(m.build(), l.kit, h), this.dash = hn(l, 512, 256, () => {
    }), this.dashMat = Gn(l, this.dash, 1, 0.2);
    const g = i(new b.PlaneGeometry(0.165, 0.0825), this.dashMat, h);
    g.position.set(0, 1.0717, -0.3821), g.rotation.x = -0.95, g.castShadow = !1, this.lens = l.own(new b.MeshBasicMaterial());
    const x = new b.SphereGeometry(0.066, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).rotateX(-Math.PI / 2).translate(0, 0.99, -0.532);
    i(x, this.lens, h).castShadow = !1, this.blinkers = l.own(new b.MeshBasicMaterial());
    for (const S of [1, -1])
      i(new b.SphereGeometry(0.024, 18, 12).scale(1.5, 0.8, 0.7).translate(S * 0.135, 0.965, -0.505), this.blinkers, h).castShadow = !1, i(new b.SphereGeometry(0.024, 18, 12).scale(0.8, 0.8, 1.3).translate(S * 0.115, 0.665, 0.845), this.blinkers).castShadow = !1;
    this.tail = l.own(new b.MeshBasicMaterial()), i(new b.SphereGeometry(0.05, 22, 14).scale(1.45, 0.62, 0.55).translate(0, 0.685, 0.925), this.tail).castShadow = !1;
    const y = (S) => {
      const O = new Ly(l, 0.078, 0.052), U = new b.Group();
      U.position.set(S * 0.31, 1.235, -0.405);
      const Z = Xo.clone().sub(U.position).normalize().add(new b.Vector3(S * 0.055, 0.02, 1).normalize()).normalize();
      U.quaternion.setFromUnitVectors(new b.Vector3(0, 0, 1), Z);
      const F = new Ft().sphere(1, Tn, { at: [0, 0, -4e-3], scale: [0.086, 0.06, 0.03] }), $ = i(F.build(), l.kit, U);
      return $.position.z = -0.024, i(new Ft().torus(0.5, 0.03, Tn, { scale: [0.162, 0.111, 0.16] }).build(), l.kit, U), O.surface.position.z = 35e-4, U.add(O.surface), h.add(U), O;
    };
    this.mirrors = { R: y(1), L: y(-1) }, this.charm.position.set(-0.262, 1.165, -0.385), h.add(this.charm);
    for (const [S, O] of [Vo, Qm].entries()) {
      const U = new Ft();
      U.torus(ia - 0.044, 0.044, jo, { rot: [0, Math.PI / 2, 0] }, 56);
      for (let Z = 0; Z < 40; Z++) for (const F of [-1, 1]) U.slab(0.026, 6e-3, 8e-3, jo, { at: [F * 0.017, Math.cos(Z / 40 * 6.2832) * (ia - 5e-4), Math.sin(Z / 40 * 6.2832) * (ia - 5e-4)], rot: [Z / 40 * 6.2832, F * 0.5, 0] });
      U.lathe([[0.125, -0.036], [0.15, -0.04], [0.156, -0.03], [0.142, -0.018], [0.142, 0.018], [0.156, 0.03], [0.15, 0.04], [0.125, 0.036]], al, { rot: [0, 0, Math.PI / 2] }, 48), U.cyl(0.032, 0.032, 0.11, al, { rot: [0, 0, Math.PI / 2] });
      for (let Z = 0; Z < 5; Z++) {
        const F = Z / 5 * Math.PI * 2;
        U.box(0.03, 0.118, 0.026, al, { at: [0, Math.cos(F) * 0.082, Math.sin(F) * 0.082], rot: [F, 0, 0] }, 8e-3);
      }
      S === 0 && U.lathe([[0.05, 0], [0.095, 0], [0.095, 4e-3], [0.05, 4e-3]], jn, { at: [0.048, 0, 0], rot: [0, 0, Math.PI / 2] }, 40);
      const J = new b.Group();
      J.position.set(0, ia, O), i(U.build(), l.kit, J), (S === 0 ? h : this.body).add(J), this.wheels.push(J);
    }
    const p = new Ft();
    p.box(0.09, 0.15, 0.52, al, { at: [-0.135, 0.25, 0.42], rot: [0.05, 0, 0] }, 0.04);
    for (let S = 0; S < 7; S++) p.box(0.012, 0.1, 0.012, al, { at: [-0.183, 0.25, 0.28 + S * 0.04] }, 4e-3);
    p.cyl(0.068, 0.068, 0.02, al, { at: [-0.18, 0.245, 0.6], rot: [0, 0, Math.PI / 2] }, 28), p.box(0.15, 0.17, 0.2, al, { at: [0, 0.3, 0.22] }, 0.03);
    for (let S = 0; S < 7; S++) p.box(0.17, 6e-3, 0.17, al, { at: [0, 0.36 + S * 0.014, 0.17] }, 2e-3);
    p.tube([[0.05, 0.27, 0.2], [0.12, 0.2, 0.26], [0.15, 0.2, 0.4]], 0.018, jn), p.lathe([[0, -0.21], [0.04, -0.21], [0.058, -0.17], [0.062, 0.14], [0.05, 0.2], [0.024, 0.215], [0.022, 0.24], [0, 0.24]], Tn, { at: [0.158, 0.245, 0.62], rot: [Math.PI / 2 - 0.12, 0, 0] }), p.box(0.012, 0.075, 0.28, jn, { at: [0.216, 0.262, 0.6], rot: [0.12, 0, 0] }, 5e-3), p.cyl(0.022, 0.022, 0.24, jn, { at: [-0.115, 0.44, 0.68], rot: [-0.18, 0, 0] });
    for (let S = 0; S < 8; S++) p.torus(0.031, 55e-4, { color: 9116948, rough: 0.4, wear: 0.7 }, { at: [-0.115, 0.36 + S * 0.022, 0.694 - S * 4e-3], rot: [Math.PI / 2, 0, 0] }, 20);
    p.tube([[-0.1, 0.2, 0.1], [-0.19, 0.1, 0.13], [-0.235, 0.012, 0.15]], 0.011, Tn), p.box(0.05, 0.01, 0.06, Tn, { at: [-0.24, 8e-3, 0.15] }, 4e-3);
    for (const S of [1, -1]) p.tube([[S * 0.1, 0.72, 0.62], [S * 0.115, 0.79, 0.78], [S * 0.1, 0.8, 0.94], [0, 0.8, 0.97]], 0.011, jn);
    for (let S = 0; S < 5; S++) p.box(0.37, 6e-3, 0.022, jo, { at: [0, 0.357, -0.3 + S * 0.075] }, 3e-3);
    p.box(0.012, 0.09, 0.07, Tn, { at: [0, 0.79, -0.352] }, 4e-3), p.tube([[-0.02, 0.72, -0.31], [0, 0.7, -0.285], [0.02, 0.72, -0.31]], 5e-3, jn), p.box(0.21, 0.12, 8e-3, { color: 14079695, rough: 0.4, wear: 0.8 }, { at: [0, 0.545, 0.935], rot: [-0.28, 0, 0] }, 3e-3), p.box(0.09, 0.2, 0.02, Tn, { at: [0, 0.56, 0.91], rot: [-0.28, 0, 0] }), i(p.build(), l.kit);
    const w = hn(l, 256, 140, (S, O, U) => {
      S.fillStyle = "#dcdcd4", S.fillRect(0, 0, O, U), S.strokeStyle = S.fillStyle = "#20242a", S.lineWidth = 5, S.strokeRect(6, 6, O - 12, U - 12), S.font = '700 66px "Arial Narrow",Arial,sans-serif', S.textAlign = "center", S.textBaseline = "middle", S.fillText("XH·0244", O / 2, U / 2 + 4);
    }), A = i(new b.PlaneGeometry(0.2, 0.11), Gn(l, w, 0, 0.4));
    A.position.set(0, 0.5462, 0.94), A.rotation.x = -0.28, this.seat.position.set(0, 0.765, 0.06);
    const M = l.own(Ke(new b.MeshStandardMaterial({ vertexColors: !0 }), l.field, { kit: !0, retro: "retro = 0.;" }));
    i(c(Iy, { color: 1512207, rough: 0.55, wear: 0.8 }, [-0.16, 0.72, 0], [0.16, 0.88, 0.82], o * 0.85), M, this.seat).position.set(0, -0.765, -0.06), this.body.add(this.seat), this.trunk.position.copy(Yy), this.trunk.rotation.set(-1.25, 0.3, 0.2), this.body.add(this.trunk), this.setLights(!1, !1, !1), this.setDash(0, !0);
  }
  setLights(l, i, o) {
    this.lens.color.setRGB(l ? 9 : 0.09, l ? 7.6 : 0.09, l ? 5.4 : 0.08), this.tail.color.setRGB(i ? 7 : l ? 1.7 : 0.09, i ? 0.32 : 0.03, 0.02), this.blinkers.color.setRGB(o ? 9 : 0.16, o ? 4 : 0.07, 0.01);
  }
  /** 儀表板：時鐘永遠停在 02:44 */
  setDash(l, i, o = !1) {
    const c = `${Math.round(l)}/${i}/${o}`;
    if (c === this.dashKey) return;
    this.dashKey = c, this.dashMat.emissive.setScalar(i ? 1.7 : 0);
    const f = this.dash.image.getContext("2d"), h = '"Consolas","Menlo",monospace';
    f.fillStyle = "#060a0a", f.fillRect(0, 0, 512, 256), f.lineWidth = 12, f.lineCap = "butt";
    const m = Math.PI * 0.8, g = Math.PI * 1.4;
    f.strokeStyle = "#17302c", f.beginPath(), f.arc(150, 140, 100, m, m + g), f.stroke(), f.strokeStyle = "#7fe8cf", f.beginPath(), f.arc(150, 140, 100, m, m + g * Math.min(1, l / 100)), f.stroke(), f.lineWidth = 3;
    for (let x = 0; x <= 10; x++) {
      const y = m + g * x / 10;
      f.beginPath(), f.moveTo(150 + Math.cos(y) * 82, 140 + Math.sin(y) * 82), f.lineTo(150 + Math.cos(y) * 92, 140 + Math.sin(y) * 92), f.stroke();
    }
    f.fillStyle = "#d6fff2", f.textAlign = "center", f.textBaseline = "middle", f.font = `700 82px ${h}`, f.fillText(String(Math.round(l)), 150, 136), f.font = `600 24px ${h}`, f.fillText("km/h", 150, 194), f.fillStyle = "#ffb056", f.font = `700 76px ${h}`, f.fillText("02:44", 382, 96), f.font = `600 24px ${h}`, f.fillStyle = o ? "#ff4a30" : "#7fe8cf", f.fillText(o ? "ENGINE !" : "FUEL", 340, 178);
    for (let x = 0; x < 5; x++)
      f.fillStyle = x < 2 && !o ? "#7fe8cf" : "#17302c", f.fillRect(392 + x * 20, 164, 14, 28);
    this.dash.needsUpdate = !0;
  }
  update(l, i, o, c) {
    const f = i * l / ia;
    for (const h of this.wheels) h.rotation.x -= f;
    this.steer.rotation.set(0, o, 0), this.body.rotation.z = -c, this.turn += (this.seatOpen * 1.12 - this.turn) * (1 - Math.exp(-5 * l)), this.seat.rotation.x = this.turn;
  }
}
const tv = (
  /* glsl */
  `
  int part = int(vPart + .5);
  vec3 q = vRest;
  float ax = abs(q.x);
  vec3 rn = abs(vRestN);
  vec2 cuv = rn.z > rn.x && rn.z > rn.y ? q.xy : (rn.x > rn.y ? q.zy : q.xz);
  vec3 g1 = texture2D(uGrunge, cuv * 1.7).rgb;
  vec3 g2 = texture2D(uGrunge, cuv * 9.).rgb;
  float rough = .8, metal = 0., retroAmt = 0., weave = 1.;
  float edge = fwidth(q.y) + fwidth(ax) * .5;
  #define BAND(v, c, w) (1. - smoothstep((w) - edge, (w) + edge, abs((v) - (c))))
  float arm = (ax - .185) * .669 + (q.y - 1.405) * -.743;
  float onArm = smoothstep(.178, .192, ax) * smoothstep(-.02, .02, arm);
  float body = 1. - smoothstep(.16, .2, ax);
  float front = step(q.z, 0.);
  if (part == 0) {
    vec3 base = uKind < .5 ? vec3(.034, .041, .055) : vec3(.105, .125, .14);
    vec3 yoke = uKind < .5 ? vec3(.19, .043, .026) : base * .8;
    float panel = uKind < .5 ? smoothstep(1.335, 1.337, q.y) * body + onArm * BAND(q.z, .0, .02) : 0.;
    diffuseColor.rgb = mix(base, yoke, clamp(panel, 0., 1.));
    float rib = max(body * step(q.y, .945), onArm * step(.507, arm));
    diffuseColor.rgb = mix(diffuseColor.rgb, base * .55, rib);
    diffuseColor.rgb *= 1. - rib * .35 * step(.5, fract((ax + q.z * .9) * 95.));
    float seam = max(max(body * BAND(q.y, 1.336, .0012), BAND(q.z, .012, .0011) * body), onArm * BAND(arm, .02, .0012));
    seam = max(seam, front * body * max(BAND(ax, .042, .001) * step(1.197, q.y) * step(q.y, 1.293), max(BAND(q.y, 1.293, .001), BAND(q.y, 1.268, .001)) * step(.042, ax) * step(ax, .128)));
    diffuseColor.rgb *= 1. - seam * .6;
    float zip = front * body * BAND(q.x, 0., .0042) * step(.91, q.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .4, .36) * (.45 + .55 * step(.5, fract(q.y * 170.))), zip);
    metal = zip; rough = mix(.62, .32, zip);
    if (uKind < .5) {
      retroAmt = max(onArm * BAND(arm, .165, .009), body * BAND(q.y, 1.31, .005) * step(.0, q.z)) * .5;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5), step(.1, retroAmt));
    }
    weave = 1. - zip;
  } else if (part == 1) {
    diffuseColor.rgb = uKind < .5 ? vec3(.052, .058, .07) : vec3(.045, .05, .05);
    diffuseColor.rgb *= 1. + .55 * smoothstep(.09, .0, abs(q.y - .5)) * front * g1.r;
    float s = max(BAND(q.z, .004, .0012), front * BAND(q.y, .73, .001) * step(.12, ax));
    diffuseColor.rgb *= 1. - s * .5;
    rough = .88;
  } else if (part == 2) {
    diffuseColor.rgb = mix(vec3(.045, .031, .022), vec3(.13, .085, .052), smoothstep(.55, .95, g1.r) * .5);
    float lace = step(q.z, -.0) * BAND(ax, .112, .021) * step(.06, q.y) * step(q.y, .235);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012), lace * step(.45, fract(q.y * 41.4)));
    rough = .42 + g1.r * .22; weave = .15;
  } else if (part == 3) {
    float t = (ax - .547) * .669 + (q.y - 1.004) * -.743;
    float n = (ax - .547) * .743 + (q.y - 1.004) * .669;
    float guard = smoothstep(.0135, .0165, n) * step(.07, t) * step(t, .112);
    diffuseColor.rgb = mix(vec3(.026, .025, .026), vec3(.1, .1, .105), guard);
    float palm = smoothstep(-.004, -.012, n) * step(.0, t);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07, .055, .042), palm * .8);
    float strap = BAND(t, .004, .0085);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .045, .03), strap * step(.0, n) * (1. - step(.5, uKind)));
    float st = max(BAND(t, -.047, .0009), BAND(q.z, .02, .0008) * step(t, .08));
    diffuseColor.rgb *= 1. + st * 1.4;
    rough = mix(.55, .3, guard) + g2.b * .12; weave = .35 * (1. - guard);
  } else if (part == 4) {
    float cheek = smoothstep(.03, .0, length(vec3(ax - .043, q.y - 1.61, q.z + .066)));
    diffuseColor.rgb = mix(vec3(.45, .285, .205), vec3(.46, .2, .15), cheek * .35);
    float lips = smoothstep(.013, .008, length(vec2(q.x * .62, (q.y - 1.5755) * 1.35))) * step(q.z, -.07);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.29, .105, .09), lips * .75);
    float sock = smoothstep(.024, .008, length(vec2(ax - .031, (q.y - 1.637) * 1.35))) * step(q.z, -.05);
    diffuseColor.rgb *= 1. - sock * .42;
    float lash = BAND(q.y, 1.6325 + (ax - .031) * (ax - .031) * 9., .0011) * step(abs(ax - .031), .0145) * step(q.z, -.06);
    diffuseColor.rgb *= 1. - lash * .85;
    float brow = BAND(q.y, 1.6585 - (ax - .03) * (ax - .03) * 7., .0032) * step(.012, ax) * step(ax, .05) * step(q.z, -.05);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02, .015, .012), brow * (.55 + .45 * g2.b));
    float hair = smoothstep(.0, .012, q.z - .012 + (q.y - 1.64) * -.25) * step(1.565, q.y) + smoothstep(1.7, 1.712, q.y);
    float beard = smoothstep(1.6, 1.56, q.y) * smoothstep(-.02, -.05, q.z) * uKind;
    diffuseColor.rgb *= 1. - beard * .3 * g2.b;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.014, .012, .011) * (.6 + g2.b), clamp(hair, 0., 1.));
    rough = mix(.52, .75, clamp(hair, 0., 1.)); weave = 0.;
  } else if (part == 5) {
    vec3 e = (q - vec3(0., 1.652, .014)) / vec3(.126, .136, .15);
    float shell = step(.93, length(e));
    diffuseColor.rgb = mix(vec3(.022), vec3(.52, .49, .43), shell);
    float stripe = BAND(q.x, .0, .017) + BAND(ax, .03, .0032);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .035, .025), clamp(stripe, 0., 1.) * shell);
    float scratch = smoothstep(.55, 1., g1.g) * shell;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .11, .1), scratch * .7);
    diffuseColor.rgb *= .75 + g1.r * .3;
    float rubber = smoothstep(-.012, -.02, q.z + .012 + (1.7 - q.y) * .12) * step(q.y, 1.722) + step(q.y, 1.55);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018), clamp(rubber, 0., 1.));
    rough = mix(mix(.85, .16 + g1.g * .25, shell), .7, clamp(rubber, 0., 1.)); weave = 0.;
    retroAmt = BAND(q.y, 1.6, .012) * shell * step(.09, q.z) * .5;
  } else if (part == 6) {
    diffuseColor.rgb = vec3(.02); rough = .86; weave = .2;
  } else if (part == 7) {
    float tape = max(BAND(q.y, 1.03, .024), BAND(q.y, 1.155, .024));
    tape = max(tape, BAND(ax, .103, .022) * step(1.155, q.y));
    float rimTape = max(tape - 0., 0.);
    diffuseColor.rgb = mix(vec3(.62, .82, .03), vec3(.95, .3, .02), max(max(BAND(q.y, 1.03, .032), BAND(q.y, 1.155, .032)), BAND(ax, .103, .03) * step(1.155, q.y)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.56, .57, .58), rimTape);
    float grid = step(.12, fract((q.x + q.y) * 210.)) * step(.12, fract((q.x - q.y) * 210.));
    retroAmt = rimTape * (.3 + grid * .55);
    diffuseColor.rgb *= .5 + g1.r * .5;
    float zip = front * BAND(q.x, 0., .004);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03), zip);
    rough = mix(.72, .34, rimTape); weave = 1. - rimTape * .8;
    totalEmissiveRadiance += diffuseColor.rgb * uGlow * mix(.35, 1., rimTape);
  } else {
    diffuseColor.rgb = vec3(.66, .43, .035) * (.55 + g1.r * .5);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.14, .11, .07), smoothstep(.6, 1., g1.g) * .8);
    float badge = step(q.z, -.1) * smoothstep(.024, .022, length(vec2(q.x, q.y - 1.716)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .52, .5), badge);
    retroAmt = badge * .3 + BAND(q.y, 1.688, .006) * step(-.06, q.z) * .4;
    rough = .3 + g1.g * .3; weave = 0.;
  }
  diffuseColor.rgb *= mix(1., .7 + g1.r * .45, .6);
`
), ev = (
  /* glsl */
  `
  if (weave > .02) {
    vec3 fm = texture2D(uFabric, cuv * (part == 3 ? 16. : 7.)).xyz * 2. - 1.;
    fm.xy *= weave * (part == 1 ? 1.15 : .9);
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
    vec2 st0 = dFdx(cuv), st1 = dFdy(cuv);
    vec3 a1 = cross(q1, normal), a0 = cross(normal, q0);
    vec3 T = a1 * st0.x + a0 * st1.x, Bt = a1 * st0.y + a0 * st1.y;
    float det = max(dot(T, T), dot(Bt, Bt));
    float sc = det == 0. ? 0. : inversesqrt(det);
    normal = normalize(T * (fm.x * sc) + Bt * (fm.y * sc) + normal * fm.z);
  }
`
), nv = (
  /* glsl */
  `
  if (uGhost > .001) {
    float nv = saturate(dot(normalize(vViewPosition), normal));
    float rim = pow(1. - nv, 1.9);
    float scan = .86 + .14 * sin(vWPos.y * 90. - uTime * 7.) * sin(vWPos.y * 13. + uTime * 2.3);
    vec3 cold = vec3(.46, .74, .82) * (rim * 1.5 + .05) * scan;
    outgoingLight = mix(outgoingLight, outgoingLight * vec3(.45, .55, .6) + cold, uGhost);
    // 越接近真人越沉進陰影：光照在身上也只剩輪廓與反光條，帽簷下看不到臉
    float solid = smoothstep(.3, .75, 1. - uGhost);
    outgoingLight *= mix(1., part == 4 ? .02 : .09, solid);
    float foot = smoothstep(.02, .5, vRest.y);
    diffuseColor.a = mix(1., clamp((.3 + rim * .8 + retroAmt * .5) * scan, 0., 1.) * mix(.12, 1., foot), uGhost) * uVisible;
  }
`
);
function av(r, l, i) {
  const o = { uKind: { value: l }, uGhost: { value: i ? 1 : 0 }, uVisible: { value: 1 }, uGlow: { value: 0.04 } }, c = new b.MeshStandardMaterial({ transparent: i });
  return Ke(c, r.field, {
    retro: "retro = retroAmt;",
    extra: {
      key: "paint" + (i ? "G" : ""),
      uniforms: o,
      vertexPars: `attribute vec3 aRest; attribute float aPart; varying vec3 vRest, vRestN; varying float vPart;
`,
      vertex: "vRest = aRest; vRestN = normal; vPart = aPart;",
      fragmentPars: `uniform sampler2D uGrunge, uFabric; uniform float uKind, uGhost, uVisible, uGlow; varying vec3 vRest, vRestN; varying float vPart;
`,
      color: tv,
      surface: `roughnessFactor = clamp(rough + (g2.r - .5) * .1, .05, 1.); metalnessFactor = metal;
`,
      normal: ev,
      final: i ? nv : ""
    }
  }), { material: r.own(c), uniforms: o };
}
const Lo = new b.Vector3(0.669, -0.743, 0), Jm = [0.185, 1.405, 0.01], Fm = [0.376, 1.193, 0.018], Zo = [0.547, 1.004, 2e-3], tf = (r, l = 0, i = 0) => [Zo[0] + Lo.x * r + Lo.y * i, Zo[1] + Lo.y * r - Lo.x * i, Zo[2] + l], lv = { shoulder: Jm, elbow: Fm, wrist: Zo, dir: Lo }, An = { hip: [0.095, 0.9, 0], knee: [0.104, 0.49, -0.01], ankle: [0.11, 0.085, 0.016], ball: [0.117, 0.03, -0.11], tip: [0.12, 0.022, -0.2] }, ji = ["index", "middle", "ring", "pinky"], Di = {
  index: { z: -0.03, root: 0.088, len: [0.042, 0.026, 0.021], r: 98e-4 },
  middle: { z: -95e-4, root: 0.092, len: [0.046, 0.029, 0.022], r: 0.01 },
  ring: { z: 0.0105, root: 0.089, len: [0.042, 0.027, 0.021], r: 96e-4 },
  pinky: { z: 0.0295, root: 0.082, len: [0.033, 0.021, 0.018], r: 86e-4 }
}, Xc = new b.Vector3(0.669 * 0.74 - 0.743 * 0.3, -0.743 * 0.74 - 0.669 * 0.3, -0.6).normalize(), Ea = (() => {
  const l = [tf(0.022, -0.024, 6e-3)];
  for (const i of [0.044, 0.033, 0.026]) {
    const o = l[l.length - 1];
    l.push([o[0] + Xc.x * i, o[1] + Xc.y * i, o[2] + Xc.z * i]);
  }
  return l;
})();
function Wo(r) {
  const l = Di[r];
  let i = l.root;
  const o = [tf(i, l.z)];
  for (const c of l.len) o.push(tf(i += c, l.z * 1.06));
  return o;
}
const iv = ([r, l, i]) => [-r, l, i], Qo = (() => {
  const r = [
    { name: "hips", parent: null, at: [0, 0.94, 0] },
    { name: "spine", parent: "hips", at: [0, 1.05, 4e-3] },
    { name: "chest", parent: "spine", at: [0, 1.2, 8e-3] },
    { name: "neck", parent: "chest", at: [0, 1.46, 0.014] },
    { name: "head", parent: "neck", at: [0, 1.555, 0] }
  ];
  for (const l of ["R", "L"]) {
    const i = (c) => l === "R" ? c : iv(c), o = (c, f, h) => r.push({ name: c + l, parent: f, at: i(h) });
    o("clav", "chest", [0.035, 1.425, 4e-3]), o("upper", "clav" + l, Jm), o("fore", "upper" + l, Fm), o("hand", "fore" + l, Zo), Ea.slice(0, 3).forEach((c, f) => o(`thumb${f}`, f ? `thumb${f - 1}${l}` : "hand" + l, c));
    for (const c of ji) Wo(c).slice(0, 3).forEach((f, h) => o(`${c}${h}`, h ? `${c}${h - 1}${l}` : "hand" + l, f));
    o("thigh", "hips", An.hip), o("shin", "thigh" + l, An.knee), o("foot", "shin" + l, An.ankle), o("toe", "foot" + l, An.ball);
  }
  return r;
})(), $o = new Map(Qo.map((r, l) => [r.name, l])), Dl = new Map(Qo.map((r) => [r.name, new b.Vector3(...r.at)])), ll = () => new b.Vector3(), Im = () => new b.Quaternion();
function ym(r, l) {
  const i = r.clone().normalize(), o = ll().crossVectors(i, l).normalize(), c = ll().crossVectors(o, i);
  return new b.Matrix4().makeBasis(i, c, o);
}
function ef(r, l, i, o) {
  return Im().setFromRotationMatrix(ym(i, o).multiply(ym(r, l).transpose()));
}
class ov {
  bones = [];
  skeleton;
  byName = /* @__PURE__ */ new Map();
  /** 角色座標中的骨頭位置與旋轉，由 solve() 逐層算出 */
  pos = /* @__PURE__ */ new Map();
  rot = /* @__PURE__ */ new Map();
  constructor(l) {
    for (const i of Qo) {
      const o = new b.Bone();
      o.name = i.name;
      const c = i.parent ? this.byName.get(i.parent) : l, f = i.parent ? Dl.get(i.parent) : ll();
      o.position.set(i.at[0] - f.x, i.at[1] - f.y, i.at[2] - f.z), c.add(o), this.byName.set(i.name, o), this.bones.push(o), this.pos.set(i.name, ll()), this.rot.set(i.name, Im());
    }
    l.updateMatrixWorld(!0), this.skeleton = new b.Skeleton(this.bones);
  }
  bone(l) {
    return this.byName.get(l);
  }
  set(l, i, o = 0, c = 0) {
    this.bone(l).rotation.set(i, o, c);
  }
  /** 骨頭在角色座標中的位置與旋轉（沿父鏈重算，永遠是最新姿勢） */
  world(l) {
    const i = this.bone(l), o = this.pos.get(l), c = this.rot.get(l), f = Qo[$o.get(l)];
    if (!f.parent)
      o.copy(i.position), c.copy(i.quaternion);
    else {
      const h = this.world(f.parent);
      o.copy(i.position).applyQuaternion(h.r).add(h.p), c.copy(h.r).multiply(i.quaternion);
    }
    return { p: o, r: c };
  }
  /** 指定骨頭在角色座標中的旋轉 */
  setWorld(l, i) {
    const o = Qo[$o.get(l)].parent;
    this.bone(l).quaternion.copy(this.world(o).r).invert().multiply(i);
  }
  /** 雙骨 IK：讓末端到達 target，關節朝 pole 方向彎。 */
  reach(l, i, o, c, f, h) {
    const m = Dl.get(l), g = Dl.get(i), x = Dl.get(o), y = m.distanceTo(g), p = g.distanceTo(x), w = this.world(l).p.clone(), A = c.clone().sub(w), M = Math.min(Math.max(A.length(), Math.abs(y - p) + 0.01), (y + p) * 0.998);
    A.normalize();
    const E = f.clone().addScaledVector(A, -f.dot(A)).normalize(), S = (y * y + M * M - p * p) / (2 * y * M), O = Math.sqrt(Math.max(0, 1 - S * S)), U = w.clone().addScaledVector(A, y * S).addScaledVector(E, y * O), J = w.clone().addScaledVector(A, M);
    this.setWorld(l, ef(ll().subVectors(g, m), h, ll().subVectors(U, w), E)), this.setWorld(i, ef(ll().subVectors(x, g), h, ll().subVectors(J, U), E));
  }
  /** curl：0 伸直，1 握拳。spread 讓手指微微分開。 */
  curl(l, i) {
    const o = l === "R" ? -1 : 1;
    for (const f of ji) {
      const h = i[f];
      this.set(`${f}0${l}`, 0, 0, o * h * 1.35), this.set(`${f}1${l}`, 0, 0, o * h * 1.6), this.set(`${f}2${l}`, 0, 0, o * h * 1.05);
    }
    const c = i.thumb;
    this.bone(`thumb0${l}`).rotation.set(c * 0.42, -o * c * 0.25, o * c * 0.75), this.bone(`thumb1${l}`).rotation.set(c * 0.3, 0, o * c * 0.5), this.bone(`thumb2${l}`).rotation.set(c * 0.3, 0, o * c * 0.55);
  }
}
const vm = {
  R: { dir: new b.Vector3(0.669, -0.743, 0), normal: new b.Vector3(-0.743, -0.669, 0) },
  L: { dir: new b.Vector3(-0.669, -0.743, 0), normal: new b.Vector3(0.743, -0.669, 0) }
}, Yo = (r, l, i) => ef(vm[r].dir, vm[r].normal, l, i), It = (r, l, i) => new b.Vector3(r, l, i), xm = It(0, 0, 1), bm = It(0, 0, -1), Zc = Yo("R", It(-0.84, 0.52, -0.1), It(0.06, 0.1, 1)), kl = () => ({
  mode: "stand",
  speed: 0,
  forward: 1,
  lean: 0,
  lookYaw: 0,
  lookPitch: 0,
  shock: 0,
  tension: 0,
  torch: !1,
  hand: null,
  ride: null,
  crouch: 0,
  touch: null
});
class Po {
  constructor(l, i, o) {
    this.opt = o, this.rig = new ov(this.root);
    const { material: c, uniforms: f } = av(l, o.kind, !!o.ghost);
    this.uniforms = f;
    const h = () => l.own(new b.MeshBasicMaterial({ colorWrite: !1, transparent: !0 })), m = (y) => (o.ghost && this.addSkin(y, h(), 1), this.addSkin(y, c, 2));
    m(i.body), o.kind === 1 && m(i.vest);
    const g = this.rig.bone("head"), x = (y, p, w) => {
      const A = new b.Mesh(y, p);
      return A.castShadow = !o.ghost, A.receiveShadow = !0, A.renderOrder = w, g.add(A), this.headMeshes.push(A), this.meshes.push(A), A;
    };
    for (const y of [i.head, o.kind === 0 ? i.helmet : i.hardhat])
      o.ghost && x(y, h(), 1), x(y, c, 2);
    if (o.kind === 0) {
      const y = new b.MeshPhysicalMaterial({ color: 658706, roughness: 0.05, metalness: 0.1, transparent: !0, opacity: 0.58, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 3.4, side: b.DoubleSide, depthWrite: !1 });
      x(i.visor, l.own(y), 3).castShadow = !1;
    }
    o.layer !== void 0 && this.meshes.forEach((y) => y.layers.set(o.layer)), this.phoneMount.quaternion.copy(Zc).invert(), this.phoneMount.position.set(0.669 * 0.094 - 0.743 * 0.0235, -0.743 * 0.094 - 0.669 * 0.0235, -0.03), this.rig.bone("handR").add(this.phoneMount);
  }
  root = new b.Group();
  rig;
  /** 手機掛點，跟著右手骨頭 */
  phoneMount = new b.Group();
  uniforms;
  headMeshes = [];
  meshes = [];
  phase = 0;
  time = Math.random() * 10;
  gait = 0;
  torch = 0;
  touch = 0;
  touchAt = It(0, 1.2, -0.4);
  addSkin(l, i, o) {
    const c = new b.SkinnedMesh(l, i);
    return c.castShadow = !this.opt.ghost, c.receiveShadow = !0, c.renderOrder = o, c.frustumCulled = !1, c.bind(this.rig.skeleton, new b.Matrix4()), this.root.add(c), this.meshes.push(c), c;
  }
  /** 第一人稱時主鏡頭看不到自己的頭，但倒影、後照鏡仍看得到。 */
  setHeadHidden(l) {
    for (const i of this.headMeshes) i.layers.set(l ? de.HEAD : this.opt.layer ?? 0);
  }
  /** 決定哪些鏡頭看得到這個人 */
  setLayer(l) {
    for (const i of this.meshes) i.layers.set(l);
  }
  setCastShadow(l) {
    for (const i of this.meshes) i.castShadow = l;
  }
  get stepPhase() {
    return this.phase;
  }
  update(l, i) {
    const o = this.rig;
    this.time += l * (1 + i.tension * 1.3);
    const c = this.time, f = Math.sin(c * 1.5) * (0.6 + i.tension * 0.9);
    this.torch = $t(this.torch, i.torch ? 1 : 0, 9, l), this.touch = $t(this.touch, i.touch ? 1 : 0, 8, l), i.touch && this.touchAt.copy(i.touch);
    for (const m of o.bones) m.quaternion.identity();
    i.mode === "ride" && i.ride ? this.ride(i, f) : this.walk(l, i, f);
    const h = Math.sin(c * 0.7) * 0.02;
    o.set("neck", i.lookPitch * 0.35 + i.shock * 0.12, i.lookYaw * 0.4, 0), o.set("head", i.lookPitch * 0.55 - f * 6e-3, i.lookYaw * 0.55 + h, -i.lean * 0.55);
  }
  walk(l, i, o) {
    const c = this.rig, f = Math.abs(i.speed);
    this.gait = $t(this.gait, ne(f / 1.2), 8, l);
    const h = this.gait, m = 0.95 + f * 0.3;
    this.phase = (this.phase + f * l / m * Math.sign(i.forward || 1) + 1) % 1;
    const g = this.phase * Math.PI * 2, x = ne((f - 2.2) / 1.6), y = i.shock, p = c.bone("hips"), w = Math.cos(g * 2) * 0.017 * h * (1 + x);
    p.position.set(Math.sin(g) * 0.018 * h + i.lean * 0.05, 0.925 - 0.012 * h - x * 0.03 + w - i.crouch * 0.3 - y * 0.05, y * 0.07), p.quaternion.setFromEuler(new b.Euler(-0.03 - x * 0.1 + y * 0.06, Math.sin(g) * 0.1 * h, Math.sin(g) * 0.03 * h)), c.set("spine", -0.03 * h - x * 0.07 - i.crouch * 0.35 + y * 0.16 + o * 4e-3, -Math.sin(g) * 0.1 * h, -Math.sin(g) * 0.03 * h), c.set("chest", 0.02 + o * 0.014 - i.crouch * 0.25 + y * 0.14, -Math.sin(g) * 0.09 * h + this.torch * 0.04, 0);
    const A = o * 8e-3 + y * 0.1;
    c.set("clavR", 0, 0, A), c.set("clavL", 0, 0, -A);
    for (const M of ["R", "L"]) {
      const E = M === "R" ? 1 : -1, S = (this.phase + (M === "R" ? 0 : 0.5)) % 1, O = m * 0.31;
      let U, J = 0, Z;
      if (S < 0.6) {
        const Y = S / 0.6;
        U = _t(-O, O, Y), Z = Y < 0.18 ? (0.18 - Y) * 1.5 : Y > 0.68 ? -(Y - 0.68) * 1.9 : 0, J = Y > 0.68 ? (Y - 0.68) * 0.22 : 0;
      } else {
        const Y = (S - 0.6) / 0.4;
        U = _t(O, -O, Y * Y * (3 - 2 * Y)), Z = _t(-0.6, 0.27, Y), J = _t(0.07, 0, Y) + Math.sin(Y * Math.PI) * (0.075 + x * 0.09);
      }
      const F = y * (M === "R" ? 0.2 : -0.04), $ = It(E * (0.108 - 0.022 * h), 0.085 + J * h, 0.016 + U * h + F + (M === "L" ? -0.02 : 0.03) * (1 - h));
      c.reach(`thigh${M}`, `shin${M}`, `foot${M}`, $, It(E * 0.12, 0, -1), bm), c.setWorld(`foot${M}`, new b.Quaternion().setFromEuler(new b.Euler(Z * h, -E * 0.13, 0, "YXZ"))), c.set(`toe${M}`, Z < 0 ? -Z * 0.85 * h : 0);
    }
    for (const M of ["R", "L"]) {
      const E = M === "R" ? 1 : -1, S = Math.sin(g) * E * (0.17 + x * 0.13) * h, O = It(E * (0.262 - 0.02 * h), 0.845 + Math.abs(S) * 0.18 + x * 0.22, 0 + S - x * 0.12);
      let U = Yo(M, It(-E * 0.08, -1, -0.12 + S * 0.8), It(-E, -0.05, 0.12));
      const J = It(E * 0.35, -0.1, 1);
      O.lerp(It(E * 0.2, 1.4, -0.33), y * 0.85), U.slerp(Yo(M, It(-E * 0.25, 0.95, -0.2), It(0, 0.15, -1)), y * 0.85);
      let Z = 0.24 + x * 0.35;
      if (M === "R" && this.torch > 0.01) {
        const $ = i.hand ?? { p: It(0.15, 1.235, -0.36), r: Zc };
        O.lerp($.p, this.torch), U = U.slerp($.r, this.torch), J.lerp(It(0.85, -1, 0.35), this.torch), Z = _t(Z, 0.36, this.torch);
      }
      M === "L" && this.touch > 0.01 && (O.lerp(this.touchAt, this.touch), U.slerp(Yo("L", It(0.1, 0.25, -1), It(0.2, -0.95, -0.2)), this.touch), J.lerp(It(-0.7, -1, 0.3), this.touch)), i.crouch > 0.01 && (O.y -= i.crouch * 0.3), c.reach(`upper${M}`, `fore${M}`, `hand${M}`, O, J, xm), c.setWorld(`hand${M}`, U);
      const F = M === "L" ? this.touch : 0;
      if (M === "R" && this.torch > 0.5) {
        c.curl(M, { thumb: 0.12, index: 0.42, middle: 0.46, ring: 0.5, pinky: 0.54 });
        continue;
      }
      c.curl(M, { thumb: _t(0.35, 0.5, Z), index: _t(Z, 0.05, F), middle: Z * 1.1 + F * 0.45, ring: Z * 1.2 + F * 0.45, pinky: Z * 1.3 + F * 0.4 });
    }
  }
  ride(l, i) {
    const o = this.rig, c = l.ride, f = o.bone("hips");
    f.position.copy(c.hips), f.position.x += l.lean * 0.03, f.quaternion.setFromEuler(new b.Euler(0.02, 0, -l.lean * 0.1)), o.set("spine", -0.1 + l.shock * 0.12, 0, l.lean * 0.08), o.set("chest", -0.07 + i * 0.012 + l.shock * 0.12, 0, l.lean * 0.1), o.set("clavR", 0, 0.12, i * 6e-3 + l.shock * 0.1), o.set("clavL", 0, -0.12, -i * 6e-3 - l.shock * 0.1);
    for (const h of ["R", "L"]) {
      const m = h === "R" ? 1 : -1;
      o.reach(`thigh${h}`, `shin${h}`, `foot${h}`, h === "R" ? c.footR : c.footL, It(m * 0.28, 0.75, -0.7), bm), o.setWorld(`foot${h}`, new b.Quaternion().setFromEuler(new b.Euler(0.1, -m * 0.16, 0, "YXZ")));
      const g = h === "R" ? c.gripR : c.gripL, x = Yo(h, It(-m * 0.1, -0.24, -1), It(0, -1, 0.24)), y = g.clone().sub(Dl.get("middle0R").clone().sub(Dl.get("handR")).multiply(It(m, 1, 1)).multiplyScalar(0.98).applyQuaternion(x)).add(It(0, 0.026, 6e-3));
      o.reach(`upper${h}`, `fore${h}`, `hand${h}`, y, It(m * 0.75, -0.75, 0.35), xm), o.setWorld(`hand${h}`, x), o.curl(h, { thumb: 0.62, index: 0.6, middle: 0.72, ring: 0.76, pinky: 0.78 });
    }
  }
  /** 供特寫使用：手電筒舉起時手機在角色座標中的標準手勢 */
  static HOLD = Zc;
}
class sv {
  constructor(l, i) {
    this.g = l, this.ending = i;
    const o = l.world;
    this.rider = { x: l.walker.x, d: l.walker.d }, o.specter.vanish(30), o.rider.setHeadHidden(!1), o.rider.root.visible = !0, i !== "again" ? (o.gate.open = 1, o.fog = 0.013, l.sound.play("metal", 0.9, { x: 0, y: 3, d: o.gateD }), l.sound.play("relay", 0.8, { x: 4.4, y: 1.3, d: o.gateD - 2 })) : (l.lights.set("blackout"), o.fan = 0, l.sound.play("relay", 1), l.sound.play("whoosh", 0.7));
  }
  t = 0;
  told = -1;
  cut = !1;
  motion = kl();
  extra = kl();
  rider = { x: 0, d: 0 };
  skip() {
    this.t = Math.max(this.t, 14.5);
  }
  /** 回傳 true 表示演出結束 */
  update(l) {
    this.t += l;
    const i = this.g, o = of[this.ending].story;
    return (this.ending === "again" ? [1.2, 4.2, 9.4] : [1.4, 5.6, 9.6]).forEach((f, h) => {
      this.t >= f && this.told < h && (this.told = h, i.say(o[h], 3.7));
    }), this.ending === "again" ? this.again(l) : this.leave(l), this.t > 14.6;
  }
  leave(l) {
    const { t: i, g: o } = this, c = o.world, f = c.camera, h = this.ending === "relay";
    c.dawn = 1, c.fan = Math.max(0.15, c.fan - l * 0.1), o.sound.setLoop("gate", i < 6.4 ? 0.34 : 0, { x: 0, y: 3, d: c.gateD });
    const m = this.motion, g = h && i > 8.2, x = Jt(0.4, 3.2, i), y = _t(this.rider.x, h ? -0.7 : 0.3, x), p = c.gateD - 5.2, w = h ? 0 : Math.max(0, i - 5.4) * 1.5, A = _t(this.rider.d, p, x) + w;
    m.mode = "walk", m.speed = i < 3.2 ? 1.1 : w > 0 ? 1.5 : 0, m.lookPitch = 0.12, m.torch = !1;
    const M = c.rider.root;
    if (M.position.set(y, 0, -A), M.rotation.y = _t(o.walker.body, 0, x), c.rider.root.visible = !g, c.rider.update(l, m), h) {
      const O = c.specter;
      i > 3 && i < 8 && !O.active && this.told < 2 && O.appear("air", 1.1, p - 2, 0, 0.95, 1.6), O.active && (O.d += 1.5 * l, O.motion.mode = "walk", O.motion.speed = 1.5, O.d > c.gateD + 2.5 && O.vanish(1.4)), O.update(l, o.time, 0);
    }
    if (g) {
      const O = c.inspector;
      this.cut || (this.cut = !0, o.sound.play("relay", 0.9), c.gate.open = 0, o.lights.set("dead")), O.root.visible = !0, O.root.position.set(y, 0, -p), O.root.rotation.y = 0, this.extra.lookPitch = -0.5 * Jt(9, 10.4, i) + 0.42 * Jt(12, 13, i), O.update(l, this.extra), c.inspector.uniforms.uGlow.value = 0.12;
      const U = Jt(8.2, 13.5, i);
      f.position.set(y + 0.9 - U * 0.5, 1.5 + U * 0.08, -(p + 2.9 - U * 1.1)), f.lookAt(new b.Vector3(y, 1.38, -p + c.origin)), f.fov = 44;
      const J = i < 8.5 ? 1 - (i - 8.2) / 0.3 : 0;
      c.pipe.post.fade = Math.max(J, Jt(13, 14.3, i)), c.pipe.post.fadeColor.setRGB(0, 0, 0), c.pipe.post.exposure = 1.25, c.torch.power = 0.55;
      const Z = f.position.clone().add(new b.Vector3(0.5, 0.3, 0));
      c.torch.aim(Z, new b.Vector3(y, 1.1, -p).sub(Z).normalize(), c.origin, l, !0, !1, 2);
      return;
    }
    const E = 3.6 - Jt(0, 5, i) * 0.5;
    f.position.set(_t(y + 0.8, 0.45, Jt(2, 6, i)), 1.72, -(A - E + (h ? 0 : Math.max(0, i - 8) * 0.25))), f.lookAt(new b.Vector3(_t(y, 0, 0.6), 1.55, -(A + 6) + c.origin)), f.fov = 58, c.torch.power = 0, c.torch.aim(f.position, new b.Vector3(0, 0, -1), c.origin, l, !1, !1);
    const S = ne(c.gate.opened);
    c.pipe.post.exposure = 1.4 - S * 0.5, c.pipe.post.fadeColor.setRGB(1, 0.95, 0.88), c.pipe.post.fade = h ? 0 : Jt(11.4, 14, i);
  }
  again(l) {
    const { t: i, g: o } = this, c = o.world, f = c.pipe.post;
    if (f.fadeColor.setRGB(0, 0, 0), i < 2.4) {
      f.fade = Jt(0.7, 2.2, i), o.foot.freeCamera(l);
      return;
    }
    this.cut || (this.cut = !0, Object.assign(c.layout, { first: 0, last: 999, loopFrom: 8, loopTo: 999, code: 9999 }), c.dawn = 0, c.fog = 0.024, c.gate.open = 0, o.lights.set("steady"), o.ride = Ur(-44), o.ride.speed = 9, o.riding = o.engineOn = !0, o.hazard = !1, c.blink = null, o.motor.mountScooter());
    const h = o.ride;
    h.speed = _t(h.speed, 11.5, l), h.d += h.speed * l, h.throttle = 0.7, h.lean = Math.sin(i * 0.8) * 0.03, o.motor.drive(l, { ...kl(), mode: "ride", ride: Km, lean: h.lean, lookPitch: -0.05 }), o.motor.rideCamera(l);
    const m = 1 - Jt(5.6, 7.6, i);
    c.camera.rotation.x -= m * 0.5, c.camera.fov = 72 - m * 26, f.fade = Math.max(1 - Jt(2.4, 3.6, i), Jt(13, 14.4, i));
  }
}
class rv {
  constructor(l) {
    this.g = l;
  }
  focus = null;
  lastFocus = null;
  focusK = 0;
  focusOn(l, i) {
    const o = this.g.world, c = this.g.walker, f = (m, g, x) => new b.Vector3(m, g, -x), h = { kind: l, p: f(0, 0, 0), look: f(i.x, i.y, i.d), fov: 46 };
    if (l === "mirror")
      h.p = f(this.g.scooterAt.x + Xo.x, Xo.y + 0.02, this.g.scooterAt.d - Xo.z), h.look = new b.Vector3().setFromMatrixPosition(o.scooter.mirrors.L.surface.matrixWorld), h.look.z -= o.origin, h.fov = 30;
    else if (l === "puddle") {
      const m = Math.hypot(i.x - c.x, i.d - c.d) || 1, g = m > 0.4 ? (i.x - c.x) / m : 0, x = m > 0.4 ? (i.d - c.d) / m : 1;
      h.p = f(i.x - g * 2.6, 1.5, i.d - x * 2.6), h.look = f(i.x, 0, i.d), h.fov = 44;
    } else l === "keypad" ? Object.assign(h, { p: f(3.92, 1.55, i.d + 0.02), side: 0.16, drop: 0.24 }) : l === "notice" ? Object.assign(h, { p: f(3.5, 1.62, i.d), side: 0.2, drop: 0.3 }) : l === "panel" ? Object.assign(h, { p: f(i.x, 1.74, i.d - 1.42), side: 0.2, drop: 0.3 }) : l === "console" && (h.p = f(3.35, 1.72, i.d), h.look = f(4.7, 1.42, i.d), h.fov = 50, h.drop = 0.32);
    this.focus = h, this.lastFocus = h, this.g.reflections.seeing.mirror = this.g.reflections.seeing.puddle = 0;
  }
  applyFocus(l) {
    const i = this.g.world;
    this.focusK = ne(this.focusK + (this.focus ? 1 : -1) * l * 2.4);
    const o = this.lastFocus;
    if (i.rider.root.visible = this.focusK < 0.35, !o || this.focusK <= 0) return;
    const c = Jt(0, 1, this.focusK), f = i.camera, h = f.quaternion.clone(), m = new b.Matrix4().lookAt(o.p, o.look, new b.Vector3(0, 1, 0)), g = f.aspect < 1 ? new b.Vector3().setFromMatrixColumn(m, 1).multiplyScalar(-(o.drop ?? 0)) : new b.Vector3().setFromMatrixColumn(m, 0).multiplyScalar(o.side ?? 0);
    f.position.lerp(g.add(o.p), c), f.quaternion.copy(h.slerp(new b.Quaternion().setFromRotationMatrix(m), c)), f.rotation.setFromQuaternion(f.quaternion, "YXZ");
    const x = f.aspect < 1 ? 1.45 : 1;
    f.fov += (o.fov * x - f.fov) * c;
  }
}
const Wm = 40 * gt, nf = 0.05;
class uv {
  constructor(l) {
    this.g = l;
  }
  lookYaw = 0;
  lookPitch = 0;
  lookIdle = 0;
  rideMotion = { ...kl(), mode: "ride", ride: Km };
  titleCamera(l) {
    const i = this.g.world, o = this.g.time * 0.16;
    this.g.ride.d = -30, this.g.ride.x = 1.55, this.drive(l, { ...this.rideMotion, speed: 0, lookYaw: Math.sin(o * 1.3) * 0.12 });
    const c = i.camera, f = c.aspect < 1;
    c.position.set((f ? 0.35 : -0.75) + Math.sin(o) * 0.16, 1.28 + Math.sin(o * 0.7) * 0.05, f ? 36.4 : 34.7), c.lookAt(new b.Vector3(f ? 0.75 : -0.35, f ? 1.9 : 2, 14 + i.origin)), c.fov = f ? 62 : 52, i.rider.setHeadHidden(!1), i.pipe.post.fade = 0, i.pipe.post.exposure = 2.3;
  }
  mountScooter() {
    const l = this.g.world;
    l.scooter.body.add(l.rider.root), l.rider.root.position.set(0, 0, 0), l.rider.root.rotation.set(0, 0, 0), l.rider.root.visible = !0, l.inspector.root.visible = !1, l.rider.setHeadHidden(!this.g.ui.third);
  }
  /** 擺放機車與騎士並更新車燈；不含操作 */
  drive(l, i) {
    const o = this.g.world, c = this.g.ride, f = o.scooter;
    f.root.position.set(c.x, 0, -c.d), f.root.rotation.y = -c.heading, f.update(l, c.speed, -c.lean * (1.1 - c.speed * 0.05), c.lean), this.g.scooterAt = { x: c.x, d: c.d };
    const h = this.g.engineOn ? 1 : 0;
    f.setLights(h > 0, c.speed > 1 && this.g.input.move().y < -0.2 && this.g.riding, !1), f.setDash(c.speed * 3.6, !0, !this.g.engineOn), o.rider.update(l, i), o.torch.power = h;
    const m = new b.Vector3(Math.sin(c.heading + c.lean * 0.35), -0.085, -Math.cos(c.heading)).normalize();
    o.torch.aim(new b.Vector3(c.x + Math.sin(c.heading) * 0.6, 0.98, -c.d - 0.62), m, o.origin, l, !0, this.g.ui.third || this.g.ui.screen !== "play");
  }
  rideCamera(l) {
    const i = this.g.world, o = this.g.ride, c = i.camera;
    if (i.scooter.root.updateWorldMatrix(!0, !0), c.near = nf, this.g.ui.third && this.g.ui.screen === "play") {
      const f = -o.heading * 0.6 + this.lookYaw, h = -0.09 + this.lookPitch * 0.7, m = 3.5, g = o.x + Math.sin(f) * m;
      c.position.set(Math.max(-4.3, Math.min(4.3, g * 0.85 + 0.1)), Math.max(0.4, 1.75 - h * 1.2), -o.d + Math.cos(f) * m), c.rotation.set(h, f, -o.lean * 0.12, "YXZ");
    } else {
      const f = c.aspect < 1;
      c.near = f ? 0.27 : nf;
      const h = Xo.clone().add(new b.Vector3(0, f ? 0.05 : 0, f ? 0.17 : 0)).applyMatrix4(i.scooter.body.matrixWorld);
      h.z -= i.origin;
      const m = this.g.engineOn ? 11e-4 * (0.4 + o.throttle) : 0;
      h.y += Math.sin(this.g.time * 83) * m, c.position.copy(h), c.rotation.set(-0.2 + this.lookPitch, -o.heading + this.lookYaw, -o.lean * 0.6, "YXZ");
    }
    c.fov = $t(c.fov, (c.aspect < 1 ? this.g.ui.third ? 82 : 90 : 72) + o.speed / 14.5 * 7, 3, l);
  }
  rideTick(l) {
    const i = this.g.world, o = this.g.ride, c = !this.g.ui.overlay && !this.g.busy, f = c ? this.g.input.move() : { x: 0, y: 0 }, h = this.g.input.buttons, m = o.speed > 0.2;
    Uy(o, { throttle: c ? Math.max(f.y > 0.25 ? f.y : 0, h.gas ? 1 : 0) : 0, brake: Math.max(f.y < -0.3 ? -f.y : 0, h.brake ? 1 : 0), turn: f.x }, l);
    const g = this.g.input.takeLook(), x = 26e-4 * this.g.ui.settings.sensitivity;
    if (c && (this.lookYaw = Math.max(-1.7, Math.min(1.7, this.lookYaw - g.x * x)), this.lookPitch = Math.max(-0.75, Math.min(0.6, this.lookPitch - g.y * x))), this.lookIdle = g.x || g.y ? 0 : this.lookIdle + l, this.lookIdle > 1.6 && o.speed > 2 && (this.lookYaw = $t(this.lookYaw, 0, 1.8, l), this.lookPitch = $t(this.lookPitch, 0, 1.8, l)), this.g.engineOn && o.d >= Xm) {
      this.g.engineOn = !1, this.g.lights.set("chain"), this.g.sound.play("stall", 0.9), this.g.sound.play("relay", 0.7, { x: 0, y: 5, d: o.d + 60 });
      for (let y = 0; y < 9; y++) this.g.sound.play("relay", 0.25 + y * 0.06, { x: y % 2 ? 2.7 : -2.7, y: 5, d: o.d + 66 - y * 8 }, { delay: 0.3 + y * 0.32, rate: 1.1 - y * 0.03, send: 0.9 });
      this.g.say("引擎……熄火了。", 3.5);
    }
    !this.g.engineOn && m && o.speed <= 0.2 && o.d >= $c - 0.1 && !this.g.busy && (this.g.busy = !0, this.g.after(1.3, () => this.g.fadeTo(1, 1.6)), this.g.after(2.2, () => this.dismount())), this.rideMotion.lean = o.lean, this.rideMotion.lookYaw = this.lookYaw * 0.8, this.rideMotion.lookPitch = this.lookPitch, this.rideMotion.tension = this.g.tension / 100, this.drive(l, this.rideMotion), this.rideCamera(l), i.specter.lift(0), this.g.store.set({ prompt: null });
  }
  dismount() {
    const l = this.g.world, i = this.g.walker;
    this.g.riding = !1, this.g.ride.d += Wm, this.g.scooterAt = { x: Math.max(1.3, this.g.ride.x), d: this.g.ride.d }, this.g.hazard = !0, this.parkScooter(), l.layout.loopFrom = 0, l.root.add(l.rider.root), i.x = this.g.scooterAt.x - 1.15, i.d = this.g.scooterAt.d - 0.9, i.yaw = i.body = -0.75, i.pitch = -0.18, this.g.setTorch(!1), this.g.lights.set("dead"), l.fog = 0.03, this.g.foot.loopChunk = Math.floor(i.d / gt), this.g.busy = !1, this.g.fadeTo(0, 0.9), this.g.store.set({ riding: !1 }), this.g.act({ type: "breakdown" }), this.g.say("前後都沒有車。連雨聲都聽不見了。", 4.5);
  }
  /** 把機車立在指定位置 */
  parkScooter() {
    const l = this.g.world.scooter;
    l.root.position.set(this.g.scooterAt.x, 0, -this.g.scooterAt.d), l.root.rotation.y = 0;
  }
}
function cv(r) {
  const { state: l, scooter: i } = r, o = [], c = (f, h, m, g, x, y = 1.7) => o.push({ id: f, label: h, x: m, y: g, d: x, reach: y });
  if (l.phase === "breakdown" && !l.seatOpen && c("seat", "打開機車座墊", i.x, 0.85, i.d - 0.36, 2.1), l.phase === "breakdown" && l.seatOpen && c("bag", "打開道具欄，替手機充電", i.x, 0.85, i.d - 0.36, 2.4), l.phase === "loop") for (const f of [-1, 0, 1]) c("notice", "閱讀夜間巡檢須知", 4.7, 1.62, r.chunk + f * 48 + Hr, 2.3);
  if (l.phase === "code" || l.phase === "power" || l.phase === "exit") {
    const f = { x: i.x - 0.31, y: 1.235, d: i.d + 0.4 };
    kr(l, "sheet") && c("sheet", "拿起破損的巡檢表", rt.sheet.x, rt.sheet.y, r.code + rt.sheet.d, 2), l.phase === "code" && (c("puddle", "凝視水窪的倒影", rt.puddle.x, 0.05, r.code + rt.puddle.d, 4.4), c("mirror", "看後照鏡", f.x, f.y, f.d, 1.9), c("keypad", "使用緊急通話箱", rt.callBox.x, rt.callBox.y, r.code + rt.callBox.d)), kr(l, "amulet") && (l.phase !== "code" || l.seen.mirror) && c("amulet", "取下褪色的平安符", f.x + 0.05, f.y - 0.1, f.d, 1.9), kr(l, "fuse") && c("fuse", "拿走保險絲", rt.callBox.x, rt.callBox.y - 0.3, r.code + rt.callBox.d), l.phase === "power" && c("panel", l.fuseIn ? "操作配電箱" : l.items.includes("fuse") ? "裝上保險絲" : "檢查配電箱", rt.panel.x, rt.panel.y, r.code + rt.panel.d, 1.9);
  }
  return l.phase === "exit" && c("console", "操作閘門總控台", 4.4, 1.25, r.console, 2), o;
}
function fv(r, l, i, o) {
  let c = null, f = 0.42;
  for (const h of r) {
    const m = Math.hypot(h.x - i.x, h.d - i.d);
    if (m > h.reach) continue;
    const g = { x: h.x - l.x, y: h.y - l.y, d: h.d - l.d }, x = Math.hypot(g.x, g.y, g.d) || 1, p = (g.x * o.x + g.y * o.y + g.d * o.d) / x - m / h.reach * 0.12;
    p > f && (f = p, c = h);
  }
  return c;
}
const wm = 3 * gt;
class hv {
  constructor(l) {
    this.g = l;
  }
  loopChunk = 0;
  crossTime = 0;
  spot = null;
  touchEnd = 0;
  space() {
    const l = this.g.world, i = this.g.state.phase, o = Math.floor(this.g.scooterAt.d / gt) * gt, c = { from: -1 / 0, to: 1 / 0, refuge: null, doorOpen: !1, scooter: this.g.scooterAt, console: null };
    return i === "breakdown" ? { ...c, from: o + 3, to: o + 44 } : i === "loop" || this.g.busy ? c : { ...c, to: l.gateD - 0.7, refuge: l.codeD, doorOpen: this.g.state.codeSolved && l.refuge.doorOpen > 0, console: this.g.consoleD };
  }
  footTick(l) {
    const i = this.g.world, o = this.g.walker, c = this.g.ui.third, f = !!this.g.ui.overlay || this.g.busy, h = this.g.input.move();
    this.g.view.focus && !this.g.ui.overlay && Math.hypot(h.x, h.y) > 0.3 && (this.g.view.focus = null);
    const m = f || this.g.view.focus ? { x: 0, y: 0 } : h, g = this.g.input.takeLook();
    !f && !this.g.view.focus && o.look(g.x, g.y, 24e-4 * this.g.ui.settings.sensitivity), o.touch && this.g.time > this.touchEnd && (o.touch = null);
    const x = this.space(), y = o.d;
    o.update(l, m, this.g.input.run && m.y > 0.2, x, c), this.g.state.phase === "breakdown" && Math.hypot(m.x, m.y) > 0.5 && (o.d < x.from + 0.05 || o.d > x.to - 0.05) && !this.g.ui.toast && this.g.toast("前面什麼都看不到。得先弄到光"), this.g.state.phase === "loop" && !this.g.busy ? this.crossing(y) : this.g.state.phase !== "breakdown" && !this.g.busy && o.d < i.codeD - gt - 20 && (o.d += gt, this.g.ui.toast || this.g.toast("往回走了很久，還是同一段路"));
    const p = Math.floor(this.g.time / 0.42) % 2 === 1, w = i.scooter;
    if (this.g.state.phase === "loop" && !this.g.busy) {
      const E = Math.round((o.d - this.g.scooterAt.d) / wm);
      E !== 0 && !p && (this.g.scooterAt = { x: this.g.scooterAt.x, d: this.g.scooterAt.d + E * wm }, this.g.motor.parkScooter());
    }
    w.setLights(!1, !1, this.g.hazard && p), i.blink = this.g.hazard ? { x: this.g.scooterAt.x, d: this.g.scooterAt.d, on: p } : null, w.setDash(0, !0, !0), w.update(l, 0, 0.32, -0.05), i.camera.near = nf, o.camera(i.camera, x, c, l), o.holdPhone(i.camera, c), o.motion.tension = this.g.tension / 100;
    const A = i.rider.root;
    A.position.set(o.x, o.y, -o.d), A.rotation.y = o.body, i.rider.update(l, o.motion), o.phase = i.rider.stepPhase, o.footfall(i.rider), A.updateWorldMatrix(!0, !0), o.aimLight(i.rider.phoneMount, i.root), i.camera.fov = $t(i.camera.fov, i.camera.aspect < 1 ? 78 : c ? 60 : 68, 6, l), this.pickUp(), this.g.view.applyFocus(l);
    const M = this.g.ui.torch && this.g.torchOk && this.g.state.phoneOn;
    if (i.torch.power = M ? 1 : 0, this.g.view.focusK > 0.5) {
      const E = new b.Vector3(0, 0, -1).applyEuler(i.camera.rotation);
      i.torch.aim(i.camera.position.clone().addScaledVector(E, -0.1).add(new b.Vector3(0, 0.25, 0)), E, i.origin, l, !1, !1, this.g.view.lastFocus?.p.distanceTo(this.g.view.lastFocus.look));
    } else i.torch.aim(o.lightFrom, o.lightDir, i.origin, l, !1, c);
  }
  /** 演出中沿用徒步鏡頭 */
  freeCamera(l) {
    const i = this.g.world;
    this.g.view.focus = null, this.g.walker.update(l, { x: 0, y: 0 }, !1, this.space(), !0), this.g.walker.camera(i.camera, this.space(), !0, l), i.rider.update(l, this.g.walker.motion), i.torch.power = 0, i.torch.aim(this.g.walker.lightFrom, this.g.walker.lightDir, i.origin, l, !1, !1);
  }
  reach(l) {
    const i = this.g.walker, o = new b.Vector3(l.x - i.x, l.y - i.y, -(l.d - i.d)).applyAxisAngle(new b.Vector3(0, 1, 0), -i.body), c = new b.Vector3(-0.17, 1.4, 0);
    o.sub(c).clampLength(0, 0.52).add(c), i.touch = o, this.touchEnd = this.g.time + 0.7;
  }
  pickUp() {
    const l = this.g.world;
    if (this.g.ui.overlay || this.g.busy || this.g.view.focus) {
      this.spot = null;
      const h = this.g.view.focus && !this.g.ui.overlay ? { id: "leave", label: "退後一步" } : null;
      this.g.ui.prompt?.id !== h?.id && this.g.store.set({ prompt: h });
      return;
    }
    const i = this.g.walker, o = cv({ state: this.g.state, scooter: this.g.scooterAt, code: l.codeD, console: this.g.consoleD, chunk: Math.floor(i.d / gt) * gt }), c = l.camera.position, f = new b.Vector3(0, 0, -1).applyEuler(l.camera.rotation);
    this.spot = fv(o, { x: c.x, y: c.y, d: -c.z }, i, { x: f.x, y: f.y, d: -f.z }), (this.g.ui.prompt?.id !== this.spot?.id || this.g.ui.prompt?.label !== this.spot?.label) && this.g.store.set({ prompt: this.spot ? { id: this.spot.id, label: this.spot.label } : null });
  }
  crossing(l) {
    const i = this.g.walker, o = (m) => m * gt, c = this.loopChunk;
    for (const m of [o(c), o(c + 1)]) (l - m) * (i.d - m) <= 0 && l !== i.d && (this.crossTime = this.g.time);
    const f = i.d > o(c + 1) + 0.9 ? 1 : i.d < o(c) - 0.9 ? -1 : 0;
    if (!f) return;
    this.loopChunk = c + f;
    const h = W3(Ic(this.g.clues.seed, c), f, this.crossTime);
    if (h.ok) return this.g.act({ type: "pass", ok: !0 });
    if (this.g.sound.play("metal", 0.5, { x: 0, y: 3, d: i.d + f * 12 }), this.g.sound.play("crackle", 0.7, { x: 0, y: 5, d: i.d }), this.g.act({ type: "pass", ok: !1 }), this.g.toast(h.reason === "dir" ? "又是同一段路。方向不對" : "又是同一段路。燈還亮著的時候不能越線"), this.loopChunk < 6) {
      const m = Wm;
      i.d += m, this.loopChunk += m / gt, this.g.scooterAt = { x: this.g.scooterAt.x, d: this.g.scooterAt.d + m }, this.g.motor.parkScooter();
    }
  }
}
const dv = { air: 0, mirror: de.MIRROR_ONLY, puddle: de.PUDDLE_ONLY };
class mv {
  person;
  motion = kl();
  x = 0;
  d = 0;
  yaw = 0;
  /** 目標不透明度 */
  goal = 0;
  shown = 0;
  seen = "air";
  held = 0;
  fade = 2.4;
  constructor(l, i) {
    this.person = new Po(l, i, { kind: 1, ghost: !0 }), this.person.root.visible = !1;
  }
  /** veil：1 是半透明的幽影，越接近 0 越像站在眼前的真人 */
  appear(l, i, o, c, f = 1, h = 2.4, m = 1) {
    this.person.uniforms.uGhost.value = m, this.seen = l, this.person.setLayer(dv[l]), this.x = i, this.d = o, this.yaw = c, this.goal = f, this.fade = h, this.motion.mode = "stand", this.motion.speed = 0, this.motion.lookYaw = this.motion.lookPitch = 0;
  }
  vanish(l = 6) {
    this.goal = 0, this.fade = l;
  }
  get active() {
    return this.goal > 0;
  }
  /** 對玩家的壓迫程度：越近越高 */
  presence(l, i) {
    return this.shown * ne(1 - Math.hypot(this.x - l, this.d - i) / 16);
  }
  update(l, i, o) {
    this.shown = $t(this.shown, this.goal, this.fade, l);
    const c = this.person.root;
    if (c.visible = this.shown > 0.02, !c.visible) return;
    c.position.set(this.x, c.position.y, -this.d), this.held += l;
    const f = 0.09 + 0.07 * Math.sin(i * 0.8) ** 2;
    if (this.held < f) return;
    c.rotation.y = this.yaw + Math.sin(i * 0.6) * 0.02, this.motion.lean = Math.sin(i * 0.45) * 0.05, this.person.update(this.held, this.motion), this.held = 0;
    const h = this.person.uniforms.uGhost.value > 0.5 && Math.sin(i * 23) * Math.sin(i * 7.3) > 0.72 ? 0.35 : 1;
    this.person.uniforms.uVisible.value = this.shown * h, this.person.uniforms.uGlow.value = 0.04 + o * 0.3;
  }
  /** 站在走道高度時墊高 */
  lift(l) {
    this.person.root.position.y = l;
  }
}
const il = (r, l, i, o) => Math.atan2(-(i - r), o - l);
class gv {
  constructor(l) {
    this.g = l;
  }
  wasLit = !0;
  rolls = 0;
  lookout = !1;
  near = 0;
  mirrorTime = 0;
  tail = 26;
  /** 答錯之後，下一次熄燈必定出現 */
  angry = !1;
  reset() {
    this.g.world.specter.vanish(30), this.lookout = !1, this.angry = !1, this.near = this.mirrorTime = 0, this.tail = 26;
  }
  update(l) {
    const i = this.g, o = i.world.specter, c = i.state.phase;
    i.scares.owns ? this.wasLit = i.lights.lit : i.riding ? this.riding() : c === "loop" ? this.looping() : i.view.focus?.kind === "mirror" ? this.mirror(l) : i.view.focus?.kind === "puddle" ? this.puddle() : c === "power" ? this.corner() : c === "exit" ? this.follow(l) : o.active && o.seen !== "air" && o.vanish(5), i.view.focus?.kind !== "mirror" && (this.mirrorTime = 0), o.update(l, i.time, i.lights.lit && !Number.isFinite(i.lights.dark) ? 0 : 1);
  }
  /** 騎乘時只在後照鏡裡，越跟越近 */
  riding() {
    const l = this.g, i = l.world.specter, o = l.ride;
    if (o.d < 130 || l.lights.mode !== "steady") {
      i.active && i.vanish(8);
      return;
    }
    const c = ne((o.d - 130) / 230), f = 19 - c * (l.gentle ? 8 : 13.5);
    i.active || i.appear("mirror", 0, 0, 0, 1, 1.2), i.x = -0.35 + c * 0.9, i.d = o.d - f, i.yaw = 0, i.motion.lookPitch = -0.12;
  }
  /** 熄燈時背對著站在前方，燈一亮就不見 */
  looping() {
    const l = this.g, i = l.world.specter, o = l.walker, c = l.lights.lit;
    if (!c && this.wasLit && (this.rolls++, this.angry || this.rolls % 3 === 0)) {
      this.angry = !1;
      const f = Math.cos(o.yaw) >= 0 ? 1 : -1, h = l.gentle ? 21 : 14;
      i.appear("air", o.x > 0 ? -1.5 : 1.5, o.d + f * h, f > 0 ? 0 : Math.PI, l.gentle ? 0.7 : 1, 3), l.gentle || l.sound.play("breath", 0.5, { x: i.x, y: 1.6, d: o.d + f * h }, { send: 0.8 });
    }
    c && !this.wasLit && i.active && (i.vanish(26), l.sound.play("crackle", 0.35, { x: i.x, y: 4.8, d: i.d })), this.wasLit = c, i.active && this.shy(l.gentle ? 13 : 7);
  }
  /** 靠太近就消失 */
  shy(l) {
    const i = this.g, o = i.world.specter;
    Math.hypot(o.x - i.walker.x, o.d - i.walker.d) > l || (o.vanish(12), i.gentle || (i.sound.play("sting", 0.42), i.walker.startle()), i.addTension(i.gentle ? 2 : 7));
  }
  /** 看後照鏡時分段逼近 */
  mirror(l) {
    const i = this.g, o = i.world.specter, c = this.mirrorTime;
    this.mirrorTime += l;
    const f = this.mirrorTime, h = i.reflections.behindMirror(1);
    if (!h) return;
    const m = i.gentle ? [15, 13, 11] : [14, 10, 7, 4.6], g = Math.min(m.length - 1, Math.floor(f / 1.25));
    c === 0 && o.appear("mirror", h.x, h.d, 0, 1, 3), Math.floor(f / 1.25) !== Math.floor(c / 1.25) && g > 0 && f < 1.25 * m.length && i.sound.play("crackle", 0.3, { x: h.x, y: 4.5, d: h.d });
    const x = i.reflections.behindMirror(m[g]);
    o.x = Math.max(-3.2, Math.min(3.2, x.x + 0.75)), o.d = x.d, o.yaw = il(o.x, o.d, i.scooterAt.x, i.scooterAt.d), f > 1.25 * m.length + 0.5 && o.active && (o.vanish(14), i.gentle || i.sound.play("breath", 0.8, { x: i.scooterAt.x + 0.4, y: 1.5, d: i.scooterAt.d - 0.9 }, { send: 0.1 }));
  }
  puddle() {
    const l = this.g, i = l.world.specter, o = l.world.camera.position, c = rt.puddle.x, f = l.world.codeD + rt.puddle.d, h = Math.hypot(c - o.x, f + o.z) || 1, m = (c - o.x) / h, g = (f + o.z) / h, x = c + m * 3.1 + g * 0.95, y = f + g * 3.1 - m * 0.95;
    (!i.active || i.seen !== "puddle") && i.appear("puddle", x, y, 0, l.gentle ? 0.6 : 0.95, 0.9), i.x = x, i.d = y, i.yaw = il(x, y, o.x, -o.z), i.motion.lookPitch = -0.5;
  }
  /** 避難通道轉角：背對著站在盡頭 */
  corner() {
    const l = this.g, i = l.world.specter, o = l.world.codeD;
    this.lookout || (this.lookout = !0, i.appear("air", rt.lookout.x, o + rt.lookout.d, 0, l.gentle ? 0.7 : 1, 2), i.lift(rt.lookout.y), this.near = 1), this.near === 1 && l.walker.x > 6.2 && l.walker.d > o + 21.4 && (this.near = 2, i.vanish(9), l.sound.play("crackle", 0.6, { x: 7.4, y: 2.4, d: o + 23.4 }), l.gentle || l.sound.play("sting", 0.3), l.addTension(l.gentle ? 2 : 8), l.say("剛才……有人站在那裡。", 3));
  }
  /** 走向出口時跟在後面，回頭看才會停 */
  follow(l) {
    const i = this.g, o = i.world.specter, c = i.walker;
    if (o.lift(0), c.x > 4.9 || (this.tail -= c.speed * l, this.tail < 0 && !o.active && (this.tail = 30, o.appear("air", c.x * 0.4, c.d - (i.gentle ? 20 : 12), 0, i.gentle ? 0.55 : 0.9, 1.4)), !o.active || o.seen !== "air")) return;
    const f = c.d - o.d;
    Math.cos(c.yaw) < -0.2 && f < 16 ? (this.near += l, this.near > 3.4 && (this.near = 2, o.vanish(4))) : f > (i.gentle ? 16 : 7) && (o.d += Math.min(c.speed * 1.12, 2.4) * l, o.motion.mode = "walk", o.motion.speed = 1.2), f < 5 && !i.gentle && o.vanish(9);
  }
}
const pv = { KeyE: "use", Enter: "use", KeyF: "torch", KeyV: "view", Tab: "bag", KeyI: "bag", KeyH: "hint", KeyM: "mute", Escape: "back" }, Mm = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
class yv {
  constructor(l) {
    this.surface = l;
    const i = (c, f, h, m) => {
      c.addEventListener(f, h, m), this.off.push(() => c.removeEventListener(f, h, m));
    };
    i(window, "keydown", (c) => {
      if (!this.enabled || this.blocked || c.ctrlKey || c.metaKey || c.altKey) return;
      const f = c.target;
      if (f && (f.tagName === "INPUT" || f.tagName === "TEXTAREA") || c.code === "Enter" && f?.tagName === "BUTTON") return;
      const h = pv[c.code];
      (h || Mm[c.code]) && c.preventDefault(), !c.repeat && (this.held.add(c.code), h && this.onKey(h));
    }), i(window, "keyup", (c) => this.held.delete(c.code)), i(window, "blur", () => this.release()), i(l, "pointerdown", (c) => {
      this.drag || (this.drag = { id: c.pointerId, x: c.clientX, y: c.clientY }, l.setPointerCapture?.(c.pointerId), l.focus?.({ preventScroll: !0 }), c.pointerType === "mouse" && this.enabled && !this.onDrag && this.lock());
    }), i(l, "pointermove", (c) => {
      if (document.pointerLockElement === l) {
        this.turn(c.movementX, c.movementY);
        return;
      }
      if (!this.drag || c.pointerId !== this.drag.id) return;
      const f = c.clientX - this.drag.x, h = c.clientY - this.drag.y;
      this.drag.x = c.clientX, this.drag.y = c.clientY;
      const m = c.pointerType === "mouse" ? 1 : 1.7;
      this.turn(f * m, h * m);
    });
    for (const c of ["pointerup", "pointercancel"]) i(l, c, (f) => {
      this.drag?.id === f.pointerId && (this.drag = null);
    });
    let o = !1;
    i(document, "pointerlockchange", () => {
      const c = document.pointerLockElement === l;
      o && !c && this.onUnlock(), o = c;
    }), i(l, "contextmenu", (c) => c.preventDefault());
  }
  held = /* @__PURE__ */ new Set();
  /** 虛擬搖桿 */
  stick = { x: 0, y: 0 };
  buttons = { run: !1, gas: !1, brake: !1 };
  look = { x: 0, y: 0 };
  onKey = () => {
  };
  /** 滑鼠鎖定被解除 */
  onUnlock = () => {
  };
  onDrag = null;
  enabled = !1;
  /** 外層暫停畫面開著時，不接收按鍵 */
  blocked = !1;
  drag = null;
  off = [];
  turn(l, i) {
    this.onDrag?.(l, i) || (this.look.x += l, this.look.y += i);
  }
  lock() {
    try {
      this.surface.requestPointerLock?.()?.catch?.(() => {
      });
    } catch {
    }
  }
  unlock() {
    document.pointerLockElement === this.surface && document.exitPointerLock();
  }
  /** 大廳虛擬按鍵或外部輸入 */
  hold(l, i) {
    i ? this.held.add(l) : this.held.delete(l);
  }
  move() {
    let l = this.stick.x, i = this.stick.y;
    for (const c of this.held) {
      const f = Mm[c];
      f && (l += f[0], i += f[1]);
    }
    const o = Math.hypot(l, i);
    return o > 1 ? { x: l / o, y: i / o } : { x: l, y: i };
  }
  get run() {
    return this.buttons.run || this.held.has("ShiftLeft") || this.held.has("ShiftRight");
  }
  takeLook() {
    const l = this.look;
    return this.look = { x: 0, y: 0 }, l;
  }
  release() {
    this.held.clear(), this.stick.x = this.stick.y = 0, this.buttons.run = this.buttons.gas = this.buttons.brake = !1, this.look.x = this.look.y = 0, this.drag = null;
  }
  dispose() {
    this.unlock(), this.off.forEach((l) => l());
  }
}
const vv = { phone: 0.33, powerbank: 0.36, sheet: 0.52, fuse: 0.2, amulet: 0.26 };
class xv {
  constructor(l, i) {
    this.items = l, this.scene.environment = i, this.scene.environmentIntensity = 0.7, this.holder.position.set(60, 0, 0), this.camera.position.set(60, 0, 1);
    const o = new b.DirectionalLight(16773596, 2.1);
    o.position.set(61, 1.6, 1.6), o.target = this.holder;
    const c = new b.DirectionalLight(10274047, 1.2);
    c.position.set(58.6, 0.6, -0.6), c.target = this.holder, this.scene.add(this.holder, o, c, new b.HemisphereLight(12568527, 3813414, 0.75));
  }
  scene = new b.Scene();
  camera = new b.PerspectiveCamera(32, 1, 0.02, 10);
  holder = new b.Group();
  item = null;
  spin = { x: 0, y: 0, vx: 0, vy: 0 };
  zoom = 1;
  /** 換上新的環境光；沒有在看道具時先擺一個，讓道具的材質也一起準備好 */
  async relight(l, i) {
    this.scene.environment = l;
    const o = !this.item;
    o && this.show("phone");
    const c = await i();
    return o && this.show(null), c;
  }
  show(l) {
    if (l === this.item || (this.item = l, this.holder.clear(), this.spin = { x: 0.12, y: -0.35, vx: 0, vy: 0 }, this.zoom = 1, !l)) return;
    const i = this.items.mesh[l].clone();
    i.position.set(0, 0, 0), i.rotation.set(0, 0, 0), i.traverse((o) => o.layers.set(0)), i.visible = !0, this.holder.add(i);
  }
  drag(l, i) {
    this.spin.vy = l * 0.55, this.spin.vx = i * 0.55, this.spin.y += l * 9e-3, this.spin.x = Math.max(-1.2, Math.min(1.2, this.spin.x + i * 9e-3));
  }
  wheel(l) {
    this.zoom = Math.max(0.6, Math.min(1.5, this.zoom + l * 8e-4));
  }
  flip() {
    this.spin.y += Math.PI;
  }
  /** portrait 時把道具往上移，讓出下方說明 */
  render(l, i, o, c) {
    if (!this.item) return;
    const f = this.spin;
    f.y += f.vy * i, f.x = Math.max(-1.2, Math.min(1.2, f.x + f.vx * i));
    const h = Math.exp(-5 * i);
    f.vx *= h, f.vy *= h, this.holder.rotation.set(f.x, f.y, 0);
    const m = c > o;
    this.camera.aspect = o / c, this.camera.position.z = vv[this.item] * (m ? 1.45 : 1.18) / (2 * Math.tan(16 * Math.PI / 180)) / (m ? Math.min(1, this.camera.aspect * 1.35) : 1) * this.zoom + 0.05;
    const g = this.camera.position.z * Math.tan(16 * Math.PI / 180);
    this.camera.position.x = 60 - (m ? 0 : g * this.camera.aspect * 0.27), this.camera.position.y = m ? -g * 0.3 : 0, this.camera.updateProjectionMatrix();
    const x = l.autoClear;
    l.autoClear = !1, l.setRenderTarget(null), l.clearDepth(), l.render(this.scene, this.camera), l.autoClear = x;
  }
}
const Sa = { jacket: 0, trousers: 1, boot: 2, glove: 3, skin: 4, helmet: 5, sole: 6, vest: 7, hardhat: 8 }, { shoulder: Yr, elbow: Vr, wrist: Wt, dir: he } = lv, Xr = (r, l) => Math.sqrt(r * r + l * l), qe = (r, l) => Math.exp(-(r * r) / (l * l)), ee = (r, l, i) => {
  const o = Math.min(1, Math.max(0, (i - r) / (l - r)));
  return o * o * (3 - 2 * o);
}, $m = (r, l, i) => Math.sin(l * 74 + Math.sin(r * 31 + i * 23) * 1.9 + i * 17) * 0.6 + Math.sin(l * 41 - r * 38 + Math.sin(i * 44) * 1.3) * 0.4, bv = Re(
  0.07,
  Yt([0, 1.275, 2e-3], [0.164, 0.19, 0.11]),
  Yt([0, 1.1, 2e-3], [0.145, 0.17, 0.104]),
  Yt([0, 0.955, 8e-3], [0.158, 0.12, 0.118]),
  Lt([-0.135, 1.402, 0.01], [0.135, 1.402, 0.01], 0.062, 0.062),
  Lt([0, 1.4, 0.012], [0, 1.47, 0.01], 0.06, 0.056)
), wv = En(Re(0.03, Lt(Yr, Vr, 0.064, 0.053), Lt(Vr, Wt, 0.052, 0.038)));
function Pm(r, l, i, o) {
  let c = bv(r, l, i);
  const f = Math.abs(r);
  o && (c = ye(c, wv(r, l, i), 0.055));
  const h = ee(0.19, 0.13, f), m = 0.013 + h * (0.017 * qe(l - 1, 0.055) - 9e-3 * ee(0.958, 0.935, l)), g = (f - Yr[0]) * he.x + (l - Yr[1]) * he.y, x = ee(0.168, 0.2, f) * ee(0, 0.08, g), y = x * (9e-3 * qe(g - 0.475, 0.04) - 7e-3 * ee(0.505, 0.525, g)), p = $m(r, l, i), w = x * 52e-4 * qe(g - 0.285, 0.075) * Math.sin(g * 190 + i * 40 + p), A = 38e-4 * p * (h * qe(l - 1.04, 0.09) + 0.55 * qe(f - 0.16, 0.05) * ee(1.2, 1.36, l) + 0.3), M = ee(0.02, -0.03, i), E = M * ee(0.045, 0.04, Math.abs(f - 0.085)) * ee(0.05, 0.046, Math.abs(l - 1.245)) * 35e-4, S = M * ee(0.02, 0.014, f) * 4e-3;
  return c - m - y - w - A - E - S;
}
const Mv = (r, l, i) => {
  const o = Xr(r / 0.95, i - 6e-3), c = 0.071 + (1.515 - l) * 0.16, f = Math.abs(o - c) - 95e-4, h = 0.012 + Math.max(0, l - 1.455) * 0.42 - Math.abs(r) - Math.max(0, i + 0.03) * 2;
  return Xt(Xt(f, Math.abs(l - 1.475) - 0.043, 0.012), h, 0.01);
}, Sv = (r, l, i) => (Math.abs(r) - Wt[0]) * he.x + (l - Wt[1]) * he.y + (i - Wt[2]) * 0 + 8e-3, Tv = (r, l, i) => {
  const o = Xt(Xt(Pm(r, l, i, !0), 0.896 - l, 0.012), Sv(r, l, i), 8e-3), c = Math.min(0.052 - Xr(r, i - 0.01), l - 1.44);
  return ye(Xt(o, c, 8e-3), Mv(r, l, i), 0.012);
}, Ev = En(Re(0.045, Yt([0.04, 0.945, 8e-3], [0.118, 0.115, 0.113]), Lt([0.09, 0.87, 0], An.knee, 0.086, 0.062), Lt(An.knee, [0.11, 0.1, 0.016], 0.06, 0.049))), Av = (r, l, i) => {
  const o = $m(r * 1.3, l * 0.9, i), c = qe(l - 0.5, 0.09) * 45e-4 * Math.sin(l * 150 + o * 1.4 + i * 30), f = qe(l - 0.2, 0.075) * (7e-3 + 6e-3 * Math.sin(l * 165 + r * 20 + o)), h = qe(l - 0.83, 0.06) * 35e-4 * Math.sin(l * 105 + Math.abs(r) * 90 + o), m = ee(0.05, 0.044, Math.abs(l - 0.68)) * ee(0.052, 0.046, Math.abs(i - 4e-3)) * ee(0.13, 0.15, Math.abs(r)) * 7e-3;
  return Xt(Xt(Ev(r, l, i) - 9e-3 - c - f - h - m - o * 16e-4, l - 1, 0.01), 0.135 - l, 0.012);
}, Ov = Re(0.03, Lt([0.11, 0.25, 0.018], [0.11, 0.075, 0.022], 0.053, 0.05), Lt([0.111, 0.062, 0.045], [0.117, 0.054, -0.1], 0.046, 0.043), Yt([0.119, 0.048, -0.142], [0.049, 0.042, 0.062])), Nv = En((r, l, i) => {
  const o = ee(0.02, -0.02, i) * ee(0.024, 0.02, Math.abs(r - 0.112)) * ee(0.05, 0.075, l) * ee(0.24, 0.225, l) * (2e-3 + 22e-4 * Math.sin(l * 260)), c = qe(l - 0.115, 0.03) * 24e-4 * Math.sin(l * 260 + i * 60), f = qe(l - 0.268, 0.013) * 5e-3;
  return Xt(Xt(Ov(r, l, i) - o - c - f, l - 0.278, 0.01), 0.018 - l, 4e-3);
}), zv = En((r, l, i) => {
  const o = 0.053 + 7e-3 * ee(0.02, -0.12, i), c = Yt([0.1155, 0.012, -0.055], [o, 0.09, 0.158])(r, l, i), f = 0.012 - (l + qe(i - 0, 0.035) * -0.012), h = 35e-4 * ee(0.012, 4e-3, l) * (Math.sin(i * 260) > 0 ? 1 : 0);
  return Math.max(Xt(c, l - 0.029, 4e-3), h - l, f - 0.012);
}), Cv = (() => {
  const r = Re(0.022, ...ji.map((h) => Lt([Wt[0] + he.x * 0.012, Wt[1] + he.y * 0.012, Wt[2] + Di[h].z * 0.55], Wo(h)[0], 0.0165, 0.0128))), l = ji.map((h) => {
    const m = Wo(h), g = Di[h].r;
    return Re(5e-3, Lt(m[0], m[1], g * 1.08, g), Lt(m[1], m[2], g * 1.02, g * 0.94), Lt(m[2], m[3], g * 0.95, g * 0.82));
  }), i = Re(7e-3, Lt(Ea[0], Ea[1], 0.0165, 0.0122), Lt(Ea[1], Ea[2], 0.012, 0.0105), Lt(Ea[2], Ea[3], 0.0106, 88e-4)), o = (h, m, g) => [Wt[0] + he.x * h - he.y * g, Wt[1] + he.y * h + he.x * g, Wt[2] + m], c = Re(8e-3, ...ji.map((h) => Yt(o(Di[h].root - 2e-3, Di[h].z, 0.0115), [98e-4, 98e-4, 88e-4]))), f = Lt([Wt[0] - he.x * 0.052, Wt[1] - he.y * 0.052, Wt[2] + 2e-3], [Wt[0] + he.x * 0.014, Wt[1] + he.y * 0.014, Wt[2]], 0.0365, 0.0315);
  return (h, m, g) => {
    let x = ye(r(h, m, g), i(h, m, g), 0.014), y = 1;
    for (const M of l) y = Math.min(y, M(h, m, g));
    x = ye(x, y, 7e-3);
    const p = (h - Wt[0]) * he.x + (m - Wt[1]) * he.y, w = qe(p - 4e-3, 9e-3) * 18e-4 + qe(p + 0.05, 7e-3) * 2e-3, A = -0.054 - p;
    return x = ye(x, Xt(f(h, m, g) - w, A, 6e-3), 0.018), ye(x, c(h, m, g), 6e-3) - 6e-4 * Math.sin(p * 330) * qe(p - 0.1, 0.05);
  };
})(), Rv = (() => {
  const r = Re(0.045, Yt([0, 1.652, 0.012], [0.0745, 0.088, 0.094]), Yt([0, 1.606, -0.022], [0.058, 0.066, 0.066]), Lt([0, 1.556, -0.052], [0, 1.545, -0.062], 0.024, 0.019)), l = Lt([0, 1.4, 0.022], [0, 1.575, 0.014], 0.058, 0.05), i = Re(0.012, Lt([0, 1.642, -0.082], [0, 1.609, -0.1], 85e-4, 0.011), En(qy([0.0105, 1.606, -0.092], 85e-4))), o = En(Lt([0.012, 1.655, -0.082], [0.046, 1.656, -0.066], 95e-4, 8e-3)), c = En(Yt([0.04, 1.614, -0.056], [0.022, 0.018, 0.02])), f = En(Yt([0.031, 1.639, -0.092], [0.0175, 0.0115, 0.017])), h = En(Yt([0.031, 1.6375, -0.0715], [0.0145, 0.011, 0.0122])), m = Re(4e-3, Lt([-0.017, 1.5775, -0.078], [0, 1.5795, -0.0865], 42e-4, 58e-4), Lt([0.017, 1.5775, -0.078], [0, 1.5795, -0.0865], 42e-4, 58e-4), Lt([-0.013, 1.5715, -0.0785], [0.013, 1.5715, -0.0785], 56e-4, 56e-4)), g = En(Pc(Yt([0.0765, 1.628, 0.012], [85e-4, 0.031, 0.018]), Yt([0.086, 1.632, 8e-3], [7e-3, 0.02, 0.011]), 6e-3));
  return (x, y, p) => {
    let w = ye(r(x, y, p), l(x, y, p), 0.035);
    w = ye(ye(w, o(x, y, p), 0.016), c(x, y, p), 0.026), w = Xt(w, -f(x, y, p), 0.014), w = ye(w, h(x, y, p), 4e-3), w = ye(ye(w, i(x, y, p), 0.014), m(x, y, p), 6e-3);
    const A = qe(y - 1.5752, 16e-4) * ee(0.022, 0.012, Math.abs(x)) * ee(-0.06, -0.075, p) * 35e-4;
    return ye(w, g(x, y, p), 7e-3) + A;
  };
})(), ki = [0, 1.652, 0.014], _v = (() => {
  const r = Yt(ki, [0.126, 0.136, 0.15]), l = Yt(ki, [0.1, 0.112, 0.124]), i = (c, f, h) => {
    const m = 1.712 - Math.abs(c) * 0.12;
    return Math.max(h + 0.028 + (1.7 - f) * 0.12, f - m);
  }, o = Lt([-0.062, 1.73, -0.112], [0.062, 1.73, -0.112], 7e-3, 7e-3);
  return (c, f, h) => {
    let m = Xt(r(c, f, h), -l(c, f, h), 0.01);
    return m = Xt(m, -i(c, f, h), 0.012), m = Xt(m, 1.535 + Math.max(0, h) * 0.1 - f, 0.012), ye(m, o(c, f, h), 0.03);
  };
})(), Dv = (() => {
  const r = Yt([0, 1.668, 8e-3], [0.113, 0.118, 0.134]), l = Yt([0, 1.675, 8e-3], [0.017, 0.12, 0.13]), i = En(Yt([0.047, 1.672, 8e-3], [9e-3, 0.106, 0.122])), o = (c, f, h) => {
    const m = ee(0.05, -0.12, h), g = Yt([0, 1.6735 - m * 6e-3, -4e-3], [0.131, 0.02, 0.152 + m * 0.03])(c, f, h);
    return Xt(g, Math.abs(f - 1.6725 + m * 6e-3) - 45e-4, 4e-3);
  };
  return (c, f, h) => ye(Xt(ye(ye(r(c, f, h), l(c, f, h), 0.01), i(c, f, h), 8e-3), 1.672 - f, 6e-3), o(c, f, h), 8e-3);
})(), kv = (r, l, i) => {
  const o = Math.abs(r);
  let c = Pm(r, l, i, !1) - 85e-4;
  c = Xt(c, 0.93 - l, 0.012), c = Xt(c, 0.112 - Xr((o - 0.232) * 1.05, (l - 1.35) * 0.82), 0.014);
  const f = ee(-0.05, 0.07, i), h = Math.min(0.14, Math.max(0, 1.47 - l) * (0.33 + f * 0.57));
  return c = Xt(c, 0.082 - h - Xr(r, Math.max(0, l - 1.52)), 0.012), Xt(c, l - 1.458, 0.01);
};
function Bv() {
  const r = [
    { bone: "hips", a: [0, 0.9, 0], b: [0, 0.99, 0], r: 0.13 },
    { bone: "spine", a: [0, 1.06, 0], b: [0, 1.15, 0], r: 0.13 },
    { bone: "chest", a: [0, 1.23, 0], b: [0, 1.39, 0], r: 0.14 },
    { bone: "neck", a: [0, 1.46, 0.01], b: [0, 1.53, 0.01], r: 0.06 }
  ];
  for (const l of ["R", "L"]) {
    const i = (c) => l === "R" ? c : [-c[0], c[1], c[2]], o = (c, f, h, m) => r.push({ bone: c + l, a: i(f), b: i(h), r: m });
    o("clav", [0.07, 1.42, 8e-3], [0.15, 1.412, 0.01], 0.06), o("upper", Yr, Vr, 0.062), o("fore", Vr, Wt, 0.05), o("hand", [Wt[0] + he.x * 0.01, Wt[1] + he.y * 0.01, Wt[2]], [Wt[0] + he.x * 0.078, Wt[1] + he.y * 0.078, Wt[2]], 0.03), Ea.slice(0, 3).forEach((c, f) => o(`thumb${f}`, c, Ea[f + 1], 0.011));
    for (const c of ji) Wo(c).slice(0, 3).forEach((f, h, m) => o(`${c}${h}`, f, m[h + 1] ?? Wo(c)[3], Di[c].r));
    o("thigh", [0.092, 0.84, 0], An.knee, 0.08), o("shin", An.knee, An.ankle, 0.058), o("foot", [0.11, 0.07, 0.03], An.ball, 0.05), o("toe", An.ball, An.tip, 0.04);
  }
  return r;
}
const jv = Bv().map((r) => ({ ...r, index: $o.get(r.bone), dist: Lt(r.a, r.b, r.r, r.r), side: r.bone.endsWith("R") ? 1 : r.bone.endsWith("L") ? -1 : 0 }));
function Uv(r, l, i) {
  const o = r.getAttribute("position"), c = jv.filter((m) => l.test(m.bone)), f = new Uint16Array(o.count * 4), h = new Float32Array(o.count * 4);
  for (let m = 0; m < o.count; m++) {
    const g = o.getX(m), x = o.getY(m), y = o.getZ(m), p = c.map((M) => ({ i: M.index, d: M.dist(g, x, y) + (M.side ? Math.max(0, -g * M.side) * 1.6 : 0) })).sort((M, E) => M.d - E.d).slice(0, 4);
    let w = 0;
    const A = p.map((M) => {
      const E = Math.exp(-(M.d - p[0].d) / i), S = E < 0.012 ? 0 : E;
      return w += S, S;
    });
    p.forEach((M, E) => {
      f[m * 4 + E] = M.i, h[m * 4 + E] = A[E] / w;
    });
  }
  r.setAttribute("skinIndex", new b.BufferAttribute(f, 4)), r.setAttribute("skinWeight", new b.BufferAttribute(h, 4));
}
function Gv(r, l) {
  const i = r.getAttribute("position").count;
  return r.setAttribute("aRest", r.getAttribute("position").clone()), r.setAttribute("aPart", new b.BufferAttribute(new Float32Array(i).fill(l), 1)), r;
}
function qv(r) {
  const l = r.clone().scale(-1, 1, 1), i = l.getAttribute("normal"), o = l.getAttribute("position");
  for (let f = 0; f < i.count; f++) {
    const h = Math.sqrt(i.getX(f) ** 2 + i.getY(f) ** 2 + i.getZ(f) ** 2) || 1;
    i.setXYZ(f, i.getX(f) / h, i.getY(f) / h, i.getZ(f) / h);
  }
  const c = l.getIndex();
  for (let f = 0; f < c.count; f += 3) {
    const h = c.getX(f);
    c.setX(f, c.getX(f + 1)), c.setX(f + 1, h);
  }
  return l.setAttribute("aRest", o.clone()), l;
}
const Ta = {
  jacket: { min: [-0.63, 0.87, -0.19], max: [0.63, 1.54, 0.19] },
  trousers: { min: [-0.23, 0.11, -0.17], max: [0.23, 1.02, 0.17] },
  boot: { min: [-0.2, -0.01, -0.23], max: [0.2, 0.3, 0.12] },
  glove: { min: [0.47, 0.78, -0.12], max: [0.74, 1.09, 0.07] },
  head: { min: [-0.11, 1.33, -0.13], max: [0.11, 1.76, 0.13] },
  helmet: { min: [-0.15, 1.51, -0.16], max: [0.15, 1.82, 0.19] },
  hardhat: { min: [-0.15, 1.64, -0.21], max: [0.15, 1.81, 0.18] },
  vest: { min: [-0.24, 0.9, -0.2], max: [0.24, 1.49, 0.2] }
};
async function Sm(r, l) {
  const i = r / 0.0125, o = (S, O, U, J, Z, F = 0.02) => {
    const $ = Gv(Zm(S, O, U * i), J);
    return Z && Uv($, Z, F), $;
  }, c = [];
  c.push(o(Tv, Ta.jacket, 0.0148, Sa.jacket, /^(hips|spine|chest|neck|clav|upper|fore)/, 0.022)), await l(), c.push(o(Av, Ta.trousers, 0.0158, Sa.trousers, /^(hips|thigh|shin)/, 0.024)), c.push(o(Nv, Ta.boot, 0.0115, Sa.boot, /^(shin|foot|toe)/, 0.014), o(zv, Ta.boot, 0.0105, Sa.sole, /^(foot|toe)/, 0.014)), await l();
  const f = o(Cv, Ta.glove, 52e-4, Sa.glove, /^(fore|hand|thumb|index|middle|ring|pinky)/, 42e-4), h = qv(f), m = $o.get("handL") - $o.get("handR"), g = h.getAttribute("skinIndex");
  for (let S = 0; S < g.count; S++) g.setXYZW(S, g.getX(S) + m, g.getY(S) + m, g.getZ(S) + m, g.getW(S) + m);
  c.push(f, h);
  const x = Hn(c);
  c.forEach((S) => S.dispose()), await l();
  const y = o(kv, Ta.vest, 0.0135, Sa.vest, /^(hips|spine|chest|clav)/, 0.022), p = Dl.get("head"), w = (S) => S.translate(-p.x, -p.y, -p.z), A = w(o(Rv, Ta.head, 64e-4, Sa.skin, null));
  await l();
  const M = w(o(_v, Ta.helmet, 88e-4, Sa.helmet, null)), E = w(o(Dv, Ta.hardhat, 8e-3, Sa.hardhat, null));
  return await l(), { body: x, vest: y, head: A, helmet: M, hardhat: E, visor: w(Hv()) };
}
function Hv() {
  const r = [], l = [], i = [];
  for (let h = 0; h <= 12; h++)
    for (let m = 0; m <= 28; m++) {
      const g = (m / 28 - 0.5) * 2 * 1.36, x = 1.722 - h / 12 * 0.172, y = Math.sqrt(Math.max(0.05, 1 - ((x - ki[1]) / 0.141) ** 2)), p = Math.sin(g) * 0.131 * y, w = ki[2] - Math.cos(g) * 0.158 * y;
      r.push(p, x, w);
      const A = new b.Vector3(p / 0.0172, (x - ki[1]) / 0.0199, (w - ki[2]) / 0.025).normalize();
      l.push(A.x, A.y, A.z);
    }
  for (let h = 0; h < 12; h++)
    for (let m = 0; m < 28; m++) {
      const g = h * 29 + m;
      i.push(g, g + 28 + 1, g + 1, g + 1, g + 28 + 1, g + 28 + 2);
    }
  const f = new b.BufferGeometry();
  return f.setAttribute("position", new b.Float32BufferAttribute(r, 3)), f.setAttribute("normal", new b.Float32BufferAttribute(l, 3)), f.setIndex(i), f;
}
const Tm = 12, Em = 22, af = new b.Matrix4(), tg = new b.Quaternion(), eg = new b.Euler(), Zr = new b.Vector3(), ng = new b.Vector3();
function Lv(r) {
  r.update(1 / 60, kl()), r.root.updateMatrixWorld(!0);
  const l = [];
  r.root.traverse((o) => {
    if (!(o instanceof b.Mesh)) return;
    const c = o.geometry, f = new b.BufferGeometry(), h = c.getAttribute("position").clone(), m = c.getAttribute("normal").clone(), g = c.getAttribute("skinIndex"), x = c.getAttribute("skinWeight"), y = o instanceof b.SkinnedMesh ? o.skeleton.bones.map((A, M) => new b.Matrix4().multiplyMatrices(A.matrixWorld, o.skeleton.boneInverses[M])) : null, p = new b.Vector3(), w = new b.Vector3();
    for (let A = 0; A < h.count; A++) {
      if (y) {
        p.set(0, 0, 0), w.set(0, 0, 0);
        for (let M = 0; M < 4; M++) {
          const E = x.getComponent(A, M);
          if (!E) continue;
          const S = y[g.getComponent(A, M)];
          p.addScaledVector(Zr.fromBufferAttribute(h, A).applyMatrix4(S), E), w.addScaledVector(Zr.fromBufferAttribute(m, A).transformDirection(S), E);
        }
      } else
        p.fromBufferAttribute(h, A).applyMatrix4(o.matrixWorld), w.fromBufferAttribute(m, A).transformDirection(o.matrixWorld);
      h.setXYZ(A, p.x, p.y, p.z), w.normalize(), m.setXYZ(A, w.x, w.y, w.z);
    }
    f.setAttribute("position", h), f.setAttribute("normal", m);
    for (const A of ["aRest", "aPart"]) f.setAttribute(A, c.getAttribute(A).clone());
    f.setIndex(c.getIndex().clone()), l.push(f);
  });
  const i = Hn(l);
  return l.forEach((o) => o.dispose()), i;
}
class Yv {
  mesh;
  figures = [];
  constructor(l, i) {
    const o = new Po(l, i, { kind: 1 }), c = l.own(Lv(o));
    let f;
    o.root.traverse((h) => {
      h instanceof b.Mesh && (f = h.material);
    }), o.uniforms.uGlow.value = 0.05, this.mesh = new b.InstancedMesh(c, f, Tm), this.mesh.frustumCulled = !1, this.mesh.count = 0, this.mesh.visible = !1, this.mesh.layers.set(de.NO_REFLECT);
  }
  show(l) {
    this.figures.splice(0, this.figures.length, ...l.slice(0, Tm)), this.commit();
  }
  commit() {
    this.figures.forEach((l, i) => {
      const o = 0.95 + i * 37 % 11 * 9e-3;
      this.mesh.setMatrixAt(i, af.compose(Zr.set(l.x, l.y, -l.d), tg.setFromEuler(eg.set(0, l.yaw, 0)), ng.setScalar(o)));
    }), this.mesh.count = this.figures.length, this.mesh.visible = this.figures.length > 0, this.mesh.instanceMatrix.needsUpdate = !0;
  }
  hide() {
    this.show([]);
  }
}
class Vv {
  mesh;
  material;
  constructor(l) {
    const i = hn(l, 256, 320, Xv);
    this.material = Gn(l, i, 0, 0.16), this.material.transparent = !0, this.material.depthWrite = !1, this.material.polygonOffset = !0, this.material.polygonOffsetFactor = -2;
    const o = l.own(new b.PlaneGeometry(0.27, 0.34).rotateY(-Math.PI / 2));
    this.mesh = new b.InstancedMesh(o, this.material, Em), this.mesh.frustumCulled = !1, this.mesh.renderOrder = 1, this.mesh.layers.set(de.NO_REFLECT), this.clear();
  }
  get count() {
    return this.mesh.count;
  }
  /** 在右側牆面補上一個手印；left 決定是哪隻手 */
  add(l, i, o, c) {
    this.mesh.count >= Em || (af.compose(Zr.set(wy(i) - 0.02, i, -l), tg.setFromEuler(eg.set(o, 0, 0)), ng.set(1, 1, c ? -1 : 1)), this.mesh.setMatrixAt(this.mesh.count++, af), this.mesh.instanceMatrix.needsUpdate = !0, this.mesh.visible = !0);
  }
  set opacity(l) {
    this.material.opacity = l, l <= 0 && this.clear();
  }
  clear() {
    this.mesh.count = 0, this.mesh.visible = !1, this.material.opacity = 1;
  }
}
function Xv(r, l, i) {
  r.clearRect(0, 0, l, i), r.fillStyle = r.strokeStyle = "#0b0d0c", r.lineCap = "round", r.beginPath(), r.ellipse(128, 178, 50, 46, 0.1, 0, Math.PI * 2), r.fill();
  const o = [
    [90, 142, 62, 62, 19],
    [112, 132, 102, 28, 21],
    [138, 132, 144, 22, 21],
    [162, 144, 184, 46, 18],
    [84, 190, 30, 150, 23]
  ];
  for (const [c, f, h, m, g] of o) {
    for (let x = 0; x < 3; x++) {
      const y = 0.12 + x * 0.32;
      r.lineWidth = g, r.beginPath(), r.moveTo(c + (h - c) * y, f + (m - f) * y), r.lineTo(c + (h - c) * (y + 0.2), f + (m - f) * (y + 0.2)), r.stroke();
    }
    r.beginPath(), r.arc(h, m, g * 0.62, 0, Math.PI * 2), r.fill();
  }
  for (const [c, f, h, m] of [[96, 205, 74, 5], [121, 214, 98, 7], [148, 210, 58, 5], [64, 70, 44, 3], [142, 30, 60, 3]])
    r.lineWidth = m, r.beginPath(), r.moveTo(c, f), r.lineTo(c + 2, f + h), r.stroke(), r.beginPath(), r.arc(c + 2, f + h, m * 0.8, 0, Math.PI * 2), r.fill();
  r.globalCompositeOperation = "destination-out";
  for (let c = 0; c < 420; c++)
    r.globalAlpha = 0.25 + c * 13 % 10 * 0.05, r.fillRect(c * 89 % l, c * 151 % i, 1 + c % 3, 1 + c * 7 % 4);
  r.globalAlpha = 0.5, r.lineWidth = 4;
  for (const [c, f, h, m] of [[88, 168, 160, 158], [90, 192, 150, 200], [104, 150, 112, 212]])
    r.beginPath(), r.moveTo(c, f), r.quadraticCurveTo(126, 178, h, m), r.stroke();
  r.globalAlpha = 1, r.globalCompositeOperation = "source-over";
}
const Qc = 44;
class Zv {
  mesh;
  constructor(l) {
    const i = new b.PlaneGeometry(1, 1), o = new b.InstancedBufferGeometry();
    o.index = i.index, o.setAttribute("position", i.getAttribute("position")), o.setAttribute("uv", i.getAttribute("uv")), o.setAttribute("k", new b.InstancedBufferAttribute(new Float32Array(Qc).map((f, h) => h - Qc / 2), 1)), o.instanceCount = Qc, l.own(o);
    const c = l.own(
      new b.ShaderMaterial({
        transparent: !0,
        depthWrite: !1,
        blending: b.AdditiveBlending,
        uniforms: { uLamp: l.field.uniforms.uLamp, glow: { value: l.glow }, gain: { value: 0.55 } },
        vertexShader: `
          attribute float k; uniform sampler2D uLamp; varying vec2 v; varying vec3 c;
          void main(){
            v = uv;
            c = texture2D(uLamp, vec2((k + 32.5) / 64., .5)).rgb;
            float side = mod(k, 2.) < .5 ? 1. : -1.;
            vec4 p = viewMatrix * vec4(side * ${On}, ${Un - 0.06}, k * 6. + 3., 1.);
            float d = length(p.xyz);
            c *= exp(-d * d * .00034) * smoothstep(2.4, 8., d);
            p.xyz *= 1. - .35 / max(d, 1.);
            p.xy += position.xy * min(2.6, d * .13);
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: "uniform sampler2D glow; uniform float gain; varying vec2 v; varying vec3 c; void main(){ gl_FragColor = vec4(c * texture2D(glow, v).a * gain, 1.); }"
      })
    );
    this.mesh = new b.Mesh(o, c), this.mesh.frustumCulled = !1, this.mesh.renderOrder = 5;
  }
}
function Qv(r, l) {
  const i = r.x > 5.4, o = (f, h, m, g) => h > 1e-3 ? (g - f) / h : h < -1e-3 ? (m - f) / h : 99, c = Math.min(o(r.x, l.x, i ? 6.4 : -4.9, i ? 13.4 : 4.9), o(r.y, l.y, 0, i ? 2.7 : 5.6), i ? 4 : 99);
  return Math.max(0.6, Math.min(14, c));
}
class Kv {
  light;
  group = new b.Group();
  cone;
  dust;
  level = 0;
  reach = 8;
  power = 0;
  constructor(l) {
    this.light = new b.SpotLight(16773336, 0, 46, 0.42, 0.7, 1.5), this.light.castShadow = !0, this.light.shadow.mapSize.set(l.quality.shadow, l.quality.shadow), this.light.shadow.bias = -6e-4, this.light.shadow.normalBias = 0.022, this.light.shadow.radius = 2.4, this.light.shadow.camera.near = 0.12, this.group.add(this.light, this.light.target);
    const i = l.own(new b.ConeGeometry(1, 1, 40, 1, !0).translate(0, -0.5, 0).rotateX(-Math.PI / 2));
    this.cone = new b.Mesh(
      i,
      l.own(
        new b.ShaderMaterial({
          transparent: !0,
          depthWrite: !1,
          side: b.DoubleSide,
          blending: b.AdditiveBlending,
          uniforms: { power: { value: 0 }, color: { value: new b.Color() } },
          vertexShader: "varying float t; varying vec3 n, e; void main(){ t = -position.z; vec4 p = modelViewMatrix * vec4(position, 1.); e = -p.xyz; n = normalMatrix * vec3(position.xy, .0); gl_Position = projectionMatrix * p; }",
          fragmentShader: `varying float t; varying vec3 n, e; uniform float power; uniform vec3 color;
            void main(){ float f = pow(abs(dot(normalize(n + 1e-4), normalize(e))), 2.2); float near = smoothstep(.25, 1.6, length(e));
            gl_FragColor = vec4(color * power * f * near * (1. - t) * (1. - t) * smoothstep(0., .05, t) * .03, 1.); }`
        })
      )
    ), this.cone.scale.set(5.2, 5.2, 13), this.cone.layers.set(de.NO_REFLECT), this.cone.frustumCulled = !1;
    const o = l.quality.id === "low" ? 160 : 420, c = new Float32Array(o * 3);
    for (let h = 0; h < o * 3; h++) c[h] = Math.random() * 10;
    const f = l.own(new b.BufferGeometry());
    f.setAttribute("position", new b.BufferAttribute(c, 3)), this.dust = new b.Points(
      f,
      l.own(
        new b.ShaderMaterial({
          transparent: !0,
          depthWrite: !1,
          blending: b.AdditiveBlending,
          uniforms: { from: { value: new b.Vector3() }, aim: { value: new b.Vector3() }, power: { value: 0 }, uTime: l.field.uniforms.uTime, size: { value: 1 } },
          vertexShader: `
            uniform vec3 from, aim; uniform float power, uTime, size; varying float a;
            void main(){
              vec3 q = position + vec3(sin(uTime * .21 + position.y) * .5, -uTime * .06, cos(uTime * .17 + position.x) * .5);
              q = mod(q - from + 5., 10.) - 5. + from;
              vec3 d = q - from; float l = length(d);
              float c = dot(d / l, aim);
              a = smoothstep(.915, .97, c) * power / (1. + l * l * .32);
              vec4 p = viewMatrix * vec4(q, 1.);
              gl_Position = projectionMatrix * p;
              gl_PointSize = clamp(size / max(.2, -p.z), 1., 7.);
            }`,
          fragmentShader: "varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .9, .74) * a * smoothstep(.5, .1, d) * .11, 1.); }"
        })
      )
    ), this.dust.frustumCulled = !1, this.dust.layers.set(de.NO_REFLECT), this.group.add(this.cone, this.dust);
  }
  /** 位置與方向以隧道座標表示；origin 是目前世界平移量 */
  aim(l, i, o, c, f, h = !0, m = 14) {
    this.level += (this.power - this.level) * (1 - Math.exp(-22 * c)), this.light.position.copy(l), this.light.target.position.copy(l).addScaledVector(i, 10), this.light.color.setRGB(1, f ? 0.8 : 0.93, f ? 0.52 : 0.82), this.reach += (Math.min(m, Qv(l, i)) - this.reach) * (1 - Math.exp(-7 * c)), this.light.intensity = this.level * (f ? 260 : 150) * Math.min(1, (this.reach / 8) ** 1.5), this.light.angle = f ? 0.55 : 0.46, this.cone.position.copy(l), this.cone.lookAt(0, 0, 0), this.cone.quaternion.setFromUnitVectors(new b.Vector3(0, 0, -1), i), this.cone.visible = h && this.level > 0.02, this.cone.material.uniforms.power.value = this.level, this.cone.material.uniforms.color.value.copy(this.light.color);
    const g = this.dust.material.uniforms;
    g.from.value.copy(l).z += o, g.aim.value.copy(i), g.power.value = this.level, this.dust.visible = this.level > 0.02;
  }
  setPixelScale(l) {
    this.dust.material.uniforms.size.value = l * 85e-4;
  }
}
const Jv = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }", Fv = `
varying vec2 v; uniform sampler2D src; uniform vec2 px;
void main(){
  vec3 c = vec3(0.);
  for (int i = 0; i < 4; i++) c += min(texture2D(src, v + (vec2(float(i / 2), mod(float(i), 2.)) - .5) * px * 2.).rgb, vec3(14.));
  c *= .25;
  float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(.7, 2.4, l), 1.);
}`, Iv = `
varying vec2 v; uniform sampler2D src; uniform vec2 px;
void main(){
  vec3 c = texture2D(src, v).rgb * 4.;
  for (int i = 0; i < 4; i++) c += texture2D(src, v + (vec2(float(i / 2), mod(float(i), 2.)) - .5) * px * 2.).rgb;
  gl_FragColor = vec4(c / 8., 1.);
}`, Wv = `
varying vec2 v; uniform sampler2D src, base; uniform vec2 px; uniform float mixUp;
void main(){
  vec3 c = vec3(0.);
  // 利用雙線性過濾，四次取樣就涵蓋 4×4 的範圍
  c += texture2D(src, v + vec2(1., .4) * px).rgb + texture2D(src, v + vec2(-.4, 1.) * px).rgb;
  c += texture2D(src, v + vec2(-1., -.4) * px).rgb + texture2D(src, v + vec2(.4, -1.) * px).rgb;
  gl_FragColor = vec4(texture2D(base, v).rgb + c * .25 * mixUp, 1.);
}`, $v = `
varying vec2 v; uniform sampler2D src, glow;
uniform float bloom, time, tension, aberration, fade, exposure, aspect, blur;
uniform vec3 fadeColor;
uniform vec2 px; uniform float fxaa;
float luma(vec3 c){ c = c / (1. + c); return dot(c, vec3(.299, .587, .114)); }
vec3 smoothEdge(vec2 p){
  vec3 m = texture2D(src, p).rgb;
  if (fxaa < .5) return m;
  float a = luma(texture2D(src, p + vec2(-1., -1.) * px).rgb), b = luma(texture2D(src, p + vec2(1., -1.) * px).rgb);
  float c = luma(texture2D(src, p + vec2(-1., 1.) * px).rgb), d = luma(texture2D(src, p + vec2(1., 1.) * px).rgb), e = luma(m);
  float lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d)));
  if (hi - lo < max(.02, hi * .09)) return m;
  vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d));
  float k = 1. / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * .03125, .0078));
  dir = clamp(dir * k, -7., 7.) * px;
  vec3 s = .5 * (texture2D(src, p - dir / 6.).rgb + texture2D(src, p + dir / 6.).rgb);
  vec3 w = s * .5 + .25 * (texture2D(src, p - dir * .5).rgb + texture2D(src, p + dir * .5).rgb);
  float l = luma(w);
  return l < lo || l > hi ? s : w;
}
vec3 aces(vec3 x){
  x = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * x;
  x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .432951) + .238081);
  return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * x, 0., 1.);
}
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec2 c = v - .5;
  float r2 = dot(c * vec2(min(aspect, 1.35), 1.), c * vec2(min(aspect, 1.35), 1.));
  vec2 off = c * r2 * aberration;
  vec3 col = smoothEdge(v);
  if (aberration > .001) { col.r = texture2D(src, v + off).r; col.b = texture2D(src, v - off).b; }
  if (blur > .001) {
    vec3 s = vec3(0.);
    for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996; s += texture2D(src, v + vec2(cos(a) / aspect, sin(a)) * blur * sqrt(float(i) + .5) * .29).rgb; }
    col = mix(col, s / 12., min(1., blur * 90.));
  }
  col += texture2D(glow, v).rgb * bloom;
  col *= exposure;
  col *= mix(1., smoothstep(.62, .06, r2), .74 + tension * .2);
  col = aces(col);
  float l = dot(col, vec3(.3, .59, .11));
  col = mix(col, vec3(l) * vec3(1.04, .97, .92), tension * .42);
  col = pow(col, vec3(1. / 2.2));
  float g = hash(gl_FragCoord.xy + fract(time * 13.7) * 311.) - .5;
  col += g * (.028 + tension * .035) * (1.15 - l);
  col = mix(col, fadeColor, fade);
  gl_FragColor = vec4(col, 1.);
}`;
function Am(r) {
  return r.extensions.has("EXT_color_buffer_float") ? { format: b.RGBFormat, type: b.UnsignedInt101111Type } : { type: b.HalfFloatType };
}
class Pv {
  constructor(l, i, o) {
    this.quality = i, this.lib = o, this.renderer = new b.WebGLRenderer({ canvas: l, antialias: !1, powerPreference: "high-performance", stencil: !1 });
    const c = this.renderer;
    c.toneMapping = b.NoToneMapping, c.shadowMap.enabled = !0, c.shadowMap.type = b.PCFShadowMap, c.shadowMap.autoUpdate = !1, c.info.autoReset = !1, this.ceiling = Math.min(i.maxRatio, window.devicePixelRatio || 1), this.ratio = this.ceiling, this.reflection = new b.WebGLRenderTarget(4, 4, { ...Am(c), samples: 0 }), o.reflect.value = this.reflection.texture, this.virtual.matrixAutoUpdate = !1, this.virtual.layers.enable(de.HEAD), this.virtual.layers.enable(de.PUDDLE_ONLY);
    const f = (h, m) => new b.ShaderMaterial({
      vertexShader: Jv,
      fragmentShader: h,
      depthTest: !1,
      depthWrite: !1,
      uniforms: Object.fromEntries(Object.entries(m).map(([g, x]) => [g, { value: x }]))
    });
    this.mats = {
      bright: f(Fv, { src: null, px: new b.Vector2() }),
      down: f(Iv, { src: null, px: new b.Vector2() }),
      up: f(Wv, { src: null, base: null, px: new b.Vector2(), mixUp: 1 }),
      final: f($v, { src: null, glow: null, bloom: 0.5, time: 0, tension: 0, aberration: 0, fade: 0, fadeColor: this.post.fadeColor, exposure: 1, aspect: 1, blur: 0, px: new b.Vector2(), fxaa: i.samples ? 0 : 1 })
    }, this.quad = new b.Mesh(new b.PlaneGeometry(2, 2), this.mats.final), this.quad.frustumCulled = !1, this.quadScene.add(this.quad), this.resize(1, 1);
  }
  renderer;
  post = { tension: 0, aberration: 0, fade: 1, fadeColor: new b.Color(0, 0, 0), exposure: 1, blur: 0 };
  /** 主畫面之前要先完成的額外繪製（後照鏡） */
  before = [];
  hdr;
  mips = [];
  ups = [];
  reflection;
  virtual = new b.PerspectiveCamera();
  quad;
  quadScene = new b.Scene();
  ortho = new b.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  mats;
  width = 1;
  height = 1;
  ratio;
  slow = 0;
  frames = 0;
  ceiling;
  steady = 0;
  /** 上一次降解析度之前的幀時間與比例，用來確認降了真的有用 */
  trial = null;
  capped = 0;
  /** 最近一段時間的平均幀時間（毫秒） */
  frameMs = 16.7;
  /** 以少量燈條烘出環境反射，讓金屬、安全帽與濕牆有東西可映。 */
  bakeEnvironment() {
    const l = new b.Scene(), i = new b.MeshBasicMaterial({ color: new b.Color(0.02, 0.016, 0.012), side: b.BackSide });
    l.add(new b.Mesh(new b.BoxGeometry(10, 6, 60), i));
    const o = new b.MeshBasicMaterial({ color: new b.Color(9, 4.6, 1.7) }), c = new b.BoxGeometry(0.7, 0.1, 1.4);
    for (let m = -4; m <= 4; m++) {
      const g = new b.Mesh(c, o);
      g.position.set(m % 2 ? 3.2 : -3.2, 2.6, m * 6), l.add(g);
    }
    const f = new b.PMREMGenerator(this.renderer), h = f.fromScene(l, 0.02, 0.1, 80);
    return f.dispose(), i.dispose(), o.dispose(), c.dispose(), this.lib.own(h).texture;
  }
  resize(l, i) {
    this.width = Math.max(1, l), this.height = Math.max(1, i), this.allocate();
  }
  allocate() {
    const l = Math.max(2, Math.round(this.width * this.ratio)), i = Math.max(2, Math.round(this.height * this.ratio));
    this.renderer.setPixelRatio(1), this.renderer.setSize(l, i, !1), this.hdr?.dispose(), [...this.mips, ...this.ups].forEach((c) => c.dispose());
    const o = Am(this.renderer);
    this.hdr = new b.WebGLRenderTarget(l, i, { ...o, samples: this.quality.samples }), this.mips = [4, 8, 16, 32, 64].map((c) => new b.WebGLRenderTarget(Math.max(1, l / c | 0), Math.max(1, i / c | 0), { ...o, depthBuffer: !1 })), this.ups = this.mips.slice(0, -1).map((c) => new b.WebGLRenderTarget(c.width, c.height, { ...o, depthBuffer: !1 })), this.reflection.setSize(Math.max(2, l * this.quality.reflect | 0), Math.max(2, i * this.quality.reflect | 0)), this.mats.final.uniforms.aspect.value = l / i, this.mats.final.uniforms.px.value.set(1 / l, 1 / i);
  }
  pass(l, i) {
    this.quad.material = l, this.renderer.setRenderTarget(i), this.renderer.render(this.quadScene, this.ortho);
  }
  /** 跑不動就逐步降低解析度，穩定一陣子後再試著升回去。 */
  adapt(l) {
    if (!(l > 250) && (this.frameMs += (l - this.frameMs) * 0.05, this.capped > 0 && (this.capped -= l), !(++this.frames < 45))) {
      if (this.trial && this.frames > 80) {
        const { ms: i, ratio: o } = this.trial;
        if (this.trial = null, this.frameMs > i * 0.94) {
          this.capped = 9e4, this.ratio = this.ceiling = o, this.settle();
          return;
        }
      }
      this.frameMs > 19.5 ? (this.slow++, this.steady = 0) : (this.slow = 0, this.steady++), this.slow > 12 && this.ratio > 0.5 && this.capped <= 0 && !this.trial ? (this.trial = { ms: this.frameMs, ratio: this.ratio }, this.ceiling = Math.max(0.5, this.ratio * 0.97), this.ratio = Math.max(0.5, this.ratio * Math.max(0.78, Math.sqrt(17.5 / this.frameMs))), this.settle()) : this.steady > 900 && this.ratio < this.ceiling * 0.98 && (this.ratio = Math.min(this.ceiling, this.ratio * 1.08), this.settle());
    }
  }
  /** 中斷期間的停頓不算進幀時間，免得恢復後誤降解析度 */
  forgive() {
    this.slow = this.frames = 0;
  }
  /**
   * 把所有材質交給顯示卡在背景編譯，全部好了才回傳 true。
   * 一次擠在第一幀編譯會卡住十幾秒，甚至讓瀏覽器誤判顯示卡當機而再次中斷。
   */
  async prepare(l, i, o, c) {
    const f = this.renderer;
    f.setRenderTarget(this.hdr), f.compile(l, i), f.setRenderTarget(null), f.compile(o.scene, o.camera);
    const h = performance.now() + 6e4;
    for (; c() && performance.now() < h && !f.info.programs.every((m) => m.isReady()); )
      await new Promise((m) => setTimeout(m, 40));
    return c();
  }
  get lost() {
    return this.renderer.getContext().isContextLost();
  }
  settle() {
    this.slow = this.steady = this.frames = 0, this.allocate();
  }
  render(l, i, o, c) {
    const f = this.renderer;
    f.info.reset(), f.shadowMap.needsUpdate = !0, l.updateMatrixWorld();
    for (const w of this.before) w(f, l, i);
    if (c) {
      const w = this.virtual, A = new b.Matrix4().makeScale(1, -1, 1);
      w.matrix.multiplyMatrices(A, i.matrixWorld).multiply(A), w.projectionMatrix.copy(i.projectionMatrix);
      const M = l.fog, E = M && M.density > 0.02 ? 96 : i.far;
      w.projectionMatrix.elements[10] = -(E + i.near) / (E - i.near), w.projectionMatrix.elements[14] = -2 * E * i.near / (E - i.near), w.projectionMatrixInverse.copy(w.projectionMatrix).invert(), w.updateMatrixWorld(!0), this.lib.reflectMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(w.projectionMatrix).multiply(w.matrixWorldInverse), f.setRenderTarget(this.reflection), f.render(l, w);
    }
    f.setRenderTarget(this.hdr), f.render(l, i);
    const { bright: h, down: m, up: g, final: x } = this.mats;
    h.uniforms.src.value = this.hdr.texture, h.uniforms.px.value.set(1 / this.hdr.width, 1 / this.hdr.height), this.pass(h, this.mips[0]);
    for (let w = 1; w < this.mips.length; w++)
      m.uniforms.src.value = this.mips[w - 1].texture, m.uniforms.px.value.set(1 / this.mips[w - 1].width, 1 / this.mips[w - 1].height), this.pass(m, this.mips[w]);
    let y = this.mips[this.mips.length - 1];
    for (let w = this.ups.length - 1; w >= 0; w--)
      g.uniforms.src.value = y.texture, g.uniforms.base.value = this.mips[w].texture, g.uniforms.px.value.set(1 / y.width, 1 / y.height), this.pass(g, this.ups[w]), y = this.ups[w];
    const p = x.uniforms;
    p.src.value = this.hdr.texture, p.glow.value = y.texture, p.bloom.value = 0.2, p.time.value = o % 97, p.tension.value = this.post.tension, p.aberration.value = this.post.aberration, p.fade.value = this.post.fade, p.exposure.value = this.post.exposure, p.blur.value = this.post.blur, this.pass(x, null);
  }
  dispose() {
    this.hdr.dispose(), this.reflection.dispose(), [...this.mips, ...this.ups].forEach((l) => l.dispose()), Object.values(this.mats).forEach((l) => l.dispose()), this.quad.geometry.dispose(), this.renderer.dispose(), this.renderer.forceContextLoss();
  }
}
const ag = [1, 0.5, 0.14], t4 = [0.62, 0.86, 1];
class hf {
  constructor(l, i, o, c, f) {
    this.lib = l, this.canvas = i, this.layout.seed = o.seed, this.pipe = new Pv(i, l.quality, l), this.fogNow = new b.FogExp2(0, this.fog), this.scene.fog = this.fogNow, this.scene.environment = this.pipe.bakeEnvironment(), this.scene.add(this.root), this.tunnel = new Ry(l), this.items = new R3(l, o), this.refuge = new By(l), this.portal = new Dy(l), this.gate = new Jr(l), this.torch = new Kv(l), this.scooter = new Py(l), this.rider = new Po(l, c, { kind: 0 }), this.inspector = new Po(l, c, { kind: 1 }), this.inspector.root.visible = !1, this.specter = new mv(l, c), this.crowd = new Yv(l, f), this.hands = new Vv(l), this.hemi = new b.HemisphereLight(3354668, 789e3, 0.25), this.puddleSign = this.sign(o.puddleDigits, de.PUDDLE_ONLY, 0.95), this.puddleSign.scale.y = -1, this.mirrorSign = this.sign(o.mirrorDigits, de.MIRROR_ONLY, 1.25), this.mirrorSign.scale.x = -1, this.mirrorSign.material.depthTest = !1, this.mirrorSign.renderOrder = 20, this.camera.layers.enable(de.NO_REFLECT), this.root.add(this.tunnel.group, this.refuge.group, this.portal.group, this.gate.group, this.torch.group, this.scooter.root), this.root.add(this.rider.root, this.inspector.root, this.specter.person.root, this.crowd.mesh, this.hands.mesh, this.puddleSign, this.mirrorSign, this.camera), this.scene.add(new Zv(l).mesh, this.hemi);
    for (const h of [this.scooter.root, this.rider.root]) h.traverse((m) => m.renderOrder ||= -1);
    this.refuge.sheetSpot.add(this.items.mesh.sheet), this.refuge.fuseShelf.add(this.items.mesh.fuse), this.scooter.charm.add(this.items.mesh.amulet), this.scooter.trunk.add(this.items.mesh.powerbank), this.rider.phoneMount.add(this.items.mesh.phone), this.pipe.before.push((h, m, g) => {
      const x = this.scooter.mirrors[this.odd++ % 2 ? "L" : "R"];
      new b.Vector3().setFromMatrixPosition(x.surface.matrixWorld).sub(new b.Vector3().setFromMatrixPosition(g.matrixWorld)).normalize().dot(new b.Vector3(0, 0, -1).transformDirection(g.matrixWorld)) > 0.35 && x.render(h, m, g);
    });
  }
  scene = new b.Scene();
  /** 所有以隧道里程擺放的東西；整組平移，讓玩家永遠留在原點附近 */
  root = new b.Group();
  camera = new b.PerspectiveCamera(72, 1, 0.05, 240);
  layout = { first: 0, last: 999, loopFrom: 8, loopTo: 999, code: 9999, seed: 1 };
  pipe;
  tunnel;
  items;
  refuge;
  portal;
  gate;
  torch;
  scooter;
  rider;
  inspector;
  specter;
  crowd;
  hands;
  puddleSign;
  mirrorSign;
  origin = 0;
  /** 0 為雨夜，1 為清晨 */
  dawn = 0;
  fog = 0.024;
  ambient = 1;
  fan = 0;
  lamp = () => ag;
  fogNow;
  hemi;
  /** 雙黃燈目前是否亮著；null 代表沒有開 */
  blink = null;
  glow = 0;
  ambientNow = 1;
  fanAngle = 0;
  odd = 0;
  static async create(l, i, o, c) {
    const f = await ff.create(i, c);
    await c(0.48, "騎士與巡檢員");
    const h = await Sm(i.voxel, () => c(0.62, "騎士與巡檢員")), m = await Sm(0.03, async () => {
    });
    for (const x of [h, m]) Object.values(x).forEach((y) => f.own(y));
    await c(0.72, "機車與隧道設備");
    const g = new hf(f, l, o, h, m);
    return await c(0.9, "點亮鈉燈"), g;
  }
  /** 只存在於倒影裡的數字 */
  sign(l, i, o) {
    const c = hn(this.lib, 512, 320, (h, m, g) => {
      h.clearRect(0, 0, m, g), h.textAlign = "center", h.textBaseline = "middle", h.font = '700 270px "Arial Narrow","Helvetica Neue",Arial,sans-serif', h.shadowColor = "#bfe9ff", h.shadowBlur = 26, h.fillStyle = "#eafaff", h.fillText(l[0], m * 0.3, g * 0.54), h.fillText(l[1], m * 0.7, g * 0.54), h.shadowBlur = 0, h.globalCompositeOperation = "destination-out";
      for (let x = 0; x < 260; x++) h.fillRect(x * 97 % m, x * 53 % g, 2 + x % 3, 6 + x * 7 % 22);
    }), f = new b.Mesh(
      this.lib.own(new b.PlaneGeometry(o * 1.6, o)),
      this.lib.own(new b.MeshBasicMaterial({ map: c, transparent: !0, depthWrite: !1, side: b.DoubleSide, fog: !1, color: new b.Color(1.5, 2.1, 2.4) }))
    );
    return f.layers.set(i), f.visible = !1, f;
  }
  get end() {
    return (this.layout.last + 1) * gt;
  }
  get gateD() {
    return this.end - 6;
  }
  get codeD() {
    return this.layout.code * gt;
  }
  /** 以鏡頭所在路段為中心重排，並更新燈光、霧與機件 */
  update(l, i, o, c, f) {
    const h = this.layout, m = Math.floor(o / gt);
    this.origin = m * gt, this.root.position.z = this.origin, this.tunnel.arrange(m, h), this.tunnel.blink(l, h, 1);
    const g = Math.abs(h.code - m) <= 3;
    this.refuge.group.visible = g, this.refuge.group.position.z = -h.code * gt, g && this.refuge.update(i, f), this.refuge.setLight(c), this.glow = $t(this.glow, this.blink?.on ? 1 : 0, this.blink?.on ? 26 : 12, i);
    const x = g && this.camera.position.x > 4.6, y = this.lib.field.uniforms.uBulb.value, p = this.lib.field.uniforms.uBulbColor.value;
    if (this.blink && !x) {
      const S = this.glow < 0.01 ? 0 : this.glow * 11;
      p.setRGB(S, 0.42 * S, 0.04 * S), y.set(this.blink.x - 0.25, 1.95, this.origin - this.blink.d, 13);
    } else {
      const S = g ? c * 16 : 0;
      p.setRGB(0.74 * S, 0.9 * S, S), y.set(rt.roomLight.x, rt.roomLight.y, this.origin - h.code * gt - rt.roomLight.d, 5.6);
    }
    const w = this.end - o, A = w < 150;
    this.gate.group.visible = A, A && (this.gate.group.position.z = -this.gateD, this.gate.update(l, i)), this.portal.group.visible = o < 100 || A && this.gate.opened > 2e-3, this.portal.group.rotation.y = A ? Math.PI : 0, this.portal.group.position.z = A ? -this.end : 0, this.portal.setDawn(this.dawn), this.portal.update(i), this.fogNow.density = $t(this.fogNow.density, this.fog, 1.4, i), this.ambientNow = $t(this.ambientNow, this.ambient, 9, i), this.scene.environmentIntensity = 0.06 + this.ambientNow * 0.42, this.hemi.intensity = 0.1 + this.ambientNow * 0.17 + this.dawn * 1.4;
    const M = this.lib.field;
    this.fanAngle += this.fan * i * 26, M.uniforms.uTime.value = l, M.uniforms.uFan.value = this.fanAngle;
    const E = this.dawn * Math.max(0, 1 - w / 60) * (A ? 1 : 0);
    M.uniforms.uFogBase.value.setRGB(35e-4 + E * 0.9, 32e-4 + E * 0.68, 34e-4 + E * 0.5);
    for (let S = -32; S < 32; S++) {
      const O = -S - 1 + this.origin / 6, U = O >= 0 && O < this.end / 6 ? this.lamp(O) : null;
      M.set(S, U ? U[0] : 0, U ? U[1] : 0, U ? U[2] : 0);
    }
    M.commit();
  }
  place(l, i, o, c) {
    l.position.set(i, o, -c);
  }
  resize(l, i) {
    this.pipe.resize(l, i), this.camera.aspect = l / i, this.torch.setPixelScale(i * this.pipe.ratio);
  }
  /** 載入時先讓平常藏起來的東西畫一次，第一次現身才不會停頓 */
  warm(l) {
    this.crowd.show(l ? [{ x: 0, y: 0, d: -20, yaw: 0 }] : []), l ? this.hands.add(-20, 1.5, 0, !1) : this.hands.clear(), this.specter.person.root.visible = l;
  }
  render(l, i) {
    this.camera.updateProjectionMatrix(), this.pipe.render(this.scene, this.camera, l, i);
  }
  /**
   * 顯示卡重新啟動後補回畫面。貼圖與模型由 three.js 自動重傳，
   * 但現場算出來的環境光、倒影與鏡面要重新畫過。途中又中斷時回傳 false。
   */
  async relight(l, i, o) {
    if (this.scene.environment = this.pipe.bakeEnvironment(), !await i.relight(this.scene.environment, () => this.pipe.prepare(this.scene, this.camera, i, o))) return !1;
    const c = [this.crowd.mesh, this.hands.mesh, this.specter.person.root].filter((f) => !f.visible);
    return c.forEach((f) => f.visible = !0), this.render(l, !0), c.forEach((f) => f.visible = !1), this.render(l, !0), this.pipe.forgive(), o();
  }
  dispose() {
    this.lib.dispose(), this.pipe.dispose();
  }
}
function Rl(r, l = 0) {
  const i = Math.sin(r * 13.7 + l) * Math.sin(r * 5.3 + l * 2.1) * Math.sin(r * 29.1 + l);
  return i > 0.3 ? 0.06 : i > 0.22 ? 0.45 : 1;
}
class e4 {
  mode = "steady";
  since = 0;
  time = 0;
  /** 值班室所在路段的第一盞燈 */
  base = -1;
  /** 復電後，里程小於此值的燈已經熄滅 */
  dark = -1 / 0;
  out = [0, 0, 0];
  set(l) {
    l !== this.mode && (this.mode = l, this.since = this.time);
  }
  get age() {
    return this.time - this.since;
  }
  /** 通話箱上方那盞冷白燈管 */
  get coldLevel() {
    return this.mode === "dim" ? Rl(this.time, 1.3) : this.mode === "full" ? 1 : 0;
  }
  /** 目前是否有整體照明，用於緊張度 */
  get lit() {
    return this.mode === "loop" ? this.time % Bi < Ko : this.mode === "steady" || this.mode === "full" || this.mode === "dim";
  }
  level(l) {
    const i = this.time, o = 0.86 + 0.14 * Math.sin(l * 7.3);
    switch (this.mode) {
      case "steady":
        return o * (l % 11 === 5 ? Rl(i, l) : 1);
      case "chain": {
        const f = (78 - l) * 0.13 - this.age;
        return f > 0 ? o * (f < 0.25 ? Rl(i * 3, l) : 1) : 0;
      }
      case "dead":
        return l % 4 === 2 ? 0.26 * Rl(i, l) : 0;
      case "loop": {
        const c = i % Bi;
        return c >= Ko ? 0 : c < 0.4 ? o * Rl(i * 4, l) * ne(c / 0.2) : o;
      }
      case "dim":
        return l % 3 === 0 ? 0.62 * o * Rl(i, l) : 0.2;
      case "full":
        return o * ne((this.age - Math.abs(l - this.base - 3) * 0.16) / 0.3) * this.edge(l);
      case "blackout":
        return 0;
    }
  }
  /** 熄燈前緣：已經過的全暗，緊鄰的那盞正在掙扎 */
  edge(l) {
    const i = l * 6 + 3 - this.dark;
    return i < 0 ? 0 : i < 6 ? Rl(this.time * 1.4, l) : 1;
  }
  at = (l) => {
    const i = l - this.base, o = (this.mode === "dim" || this.mode === "full") && (i === 2 || i === 3), c = o ? this.coldLevel * 0.8 * this.edge(l) : this.level(l), f = o ? t4 : ag;
    return this.out[0] = f[0] * c, this.out[1] = f[1] * c, this.out[2] = f[2] * c, this.out;
  };
}
class n4 {
  constructor(l) {
    this.g = l;
  }
  seeing = { puddle: 0, mirror: 0 };
  /** 沿著後照鏡的真實反射方向往後 distance 公尺 */
  behindMirror(l) {
    const i = this.g.world, o = i.scooter.mirrors.L.surface.matrixWorld, c = new b.Vector3().setFromMatrixPosition(o);
    c.z -= i.origin;
    const f = new b.Vector3().setFromMatrixColumn(o, 2).normalize(), h = c.clone().sub(i.camera.position).normalize();
    if (h.dot(f) > -0.05) return null;
    const m = h.addScaledVector(f, -2 * h.dot(f)).normalize(), g = Math.abs(m.x) > 0.01 ? (3.6 - Math.sign(m.x) * c.x) / Math.abs(m.x) : 99, x = Math.min(l, Math.max(1.5, g));
    return { x: c.x + m.x * x, y: Math.max(1, Math.min(2.6, c.y + m.y * x)), d: -(c.z + m.z * x), dir: m };
  }
  signs() {
    const l = this.g.world, i = this.g.state.phase === "code" && !this.g.riding && !this.g.busy;
    l.lib.hatch.value = this.g.state.phase === "loop" ? 1 : 0;
    const o = l.lib.bigPuddle.value, c = l.layout.code < 9e3;
    o.set(rt.puddle.x, c ? -(l.codeD + rt.puddle.d) + l.origin : -9999, rt.puddle.rx, rt.puddle.rd);
    const f = l.camera.position, h = l.puddleSign, m = rt.puddle.x - f.x, g = l.codeD + rt.puddle.d + f.z, x = Math.hypot(m, g);
    if (h.visible = i && x < 7 && x > 0.6, h.visible) {
      const w = m / x, A = g / x;
      h.position.set(rt.puddle.x + w * 2.1, Math.min(2.4, Math.max(0.55, f.y * 2.1 / x)), -(l.codeD + rt.puddle.d + A * 2.1)), h.rotation.y = Math.atan2(-w, A), h.material.opacity = Jt(7, 4.5, x) * (0.75 + 0.25 * Math.sin(this.g.time * 2.3));
    }
    const y = l.mirrorSign, p = i && Math.hypot(f.x - this.g.scooterAt.x, -f.z - this.g.scooterAt.d) < 3 ? this.behindMirror(6.5) : null;
    y.visible = !!p, p && (y.position.set(p.x, p.y, -p.d), y.rotation.order = "YXZ", y.rotation.set(Math.asin(p.dir.y), Math.atan2(-p.dir.x, -p.dir.z), 0), y.material.opacity = 0.8 + 0.2 * Math.sin(this.g.time * 3.1));
  }
  /** 視線停在倒影上夠久才算看見 */
  watch(l) {
    if (this.g.state.phase !== "code" || this.g.ui.screen !== "play") return;
    const i = this.g.world, o = new b.Vector3(0, 0, -1).applyEuler(i.camera.rotation), c = (g, x, y, p) => new b.Vector3(g, x, y).sub(i.camera.position).normalize().dot(o) > p, f = i.puddleSign.visible && c(rt.puddle.x, 0, -(i.codeD + rt.puddle.d), 0.95);
    this.seeing.puddle = f ? this.seeing.puddle + l : 0;
    const h = new b.Vector3().setFromMatrixPosition(i.scooter.mirrors.L.surface.matrixWorld), m = i.mirrorSign.visible && c(h.x, h.y, h.z - i.origin, 0.992) && h.setZ(h.z - i.origin).distanceTo(i.camera.position) < 1.4;
    this.seeing.mirror = m ? this.seeing.mirror + l : 0, this.seeing.puddle > 1.6 && this.g.act({ type: "see", where: "puddle" }), this.seeing.mirror > 1.8 && this.g.act({ type: "see", where: "mirror" });
  }
}
const a4 = 9, df = [
  { id: "roadside", phase: "ride", key: !0, when: (r) => r.ride > 40 && r.ride < 90 },
  { id: "crowd", phase: "loop", key: !0, when: (r) => r.progress >= 2 && r.darkFor > 0 && r.darkFor < 0.5 },
  { id: "hands", phase: "loop", when: (r) => r.progress >= 1 && r.litFor > 3 },
  { id: "horn", phase: "loop", when: (r) => r.progress >= 1 && r.scooter > 9 && r.scooter < 30 },
  { id: "door", phase: "code", when: (r) => !r.codeSolved && r.door < 5.5 },
  { id: "call", phase: "code", when: (r) => !r.codeSolved && r.clue && r.box > 3.2 && r.box < 16 },
  { id: "doorway", phase: "exit", key: !0, when: (r) => r.inRoom },
  { id: "chase", phase: "exit", key: !0, when: (r) => r.leaving }
];
df.map((r) => r.id);
const l4 = (r) => df.find((l) => l.id === r).phase;
class i4 {
  done = /* @__PURE__ */ new Set();
  rest = 0;
  next(l, i, o) {
    if (o)
      return this.rest = a4, null;
    if (this.rest = Math.max(0, this.rest - i), !l.free) return null;
    const c = df.find((f) => f.phase === l.phase && !this.done.has(f.id) && (f.key || this.rest <= 0) && f.when(l));
    return c ? (this.done.add(c.id), c.id) : null;
  }
  reset() {
    this.done.clear(), this.rest = 0;
  }
}
const o4 = 82, Kc = (r, l) => Math.max(r, Math.min(o4, r + l));
function s4(r, l, i, o) {
  return o && l - r < 30 ? r : l - (r + 6) >= i ? r + 6 : r;
}
const Om = 122, Ni = { x: 12.87, y: Ot + 0.975, d: 24.5 };
class r4 {
  constructor(l) {
    this.g = l;
  }
  plan = new i4();
  now = null;
  t = 0;
  was = 0;
  /** 盯著人影看了多久 */
  stare = 0;
  count = 0;
  bell = 0;
  front = null;
  creep = 0;
  feed = 0;
  looked = !1;
  /** 來電演出：0 還在響、1 已接起、2 掛斷後身後有人 */
  stage = 0;
  /** 值班室燈光倍率 */
  room = 1;
  /** 人影正由這裡使用，平常的異象排程要讓開 */
  get owns() {
    return this.front !== null || this.now === "roadside" || this.now === "horn" || this.now === "crowd" || this.now === "doorway" || this.now === "call" && this.stage === 2;
  }
  reset() {
    this.end(), this.plan.reset(), this.front = null, this.g.lights.dark = -1 / 0, this.feed = 0, this.looked = !1, this.g.world.refuge.setFeed(0);
  }
  /** 結局開始前收掉所有演出 */
  stop() {
    this.end(), this.front = null, this.g.lights.dark = -1 / 0;
  }
  end() {
    const l = this.g.world;
    this.owns && l.specter.vanish(20), this.now = null, this.t = this.was = this.stare = this.count = this.stage = this.bell = 0, this.room = 1, l.crowd.hide(), l.hands.clear(), l.refuge.rattle = 0;
  }
  update(l) {
    const i = this.g;
    if (i.busy) {
      (this.now || this.front !== null) && this.stop();
      return;
    }
    this.now && l4(this.now) !== i.state.phase && this.end();
    const o = this.plan.next(this.scene(), l, this.now !== null);
    o === "chase" ? this.front = i.walker.d - 34 : o && this.begin(o), i.state.phase === "exit" && this.front === null && this.plan.done.has("chase") && i.walker.x < 4.2 && (this.front = i.walker.d - 34), this.now && (this.was = this.t, this.t += l, this[this.now](l)), this.front !== null && this.chase(l), this.monitor();
  }
  begin(l) {
    this.end(), this.now = l;
  }
  scene() {
    const l = this.g, i = l.walker, o = l.world.codeD, c = l.time % Bi, f = (h, m) => Math.hypot(i.x - h, i.d - m);
    return {
      phase: l.state.phase,
      free: l.ui.screen === "play" && !l.ui.overlay && !l.view.focus && !l.busy,
      ride: l.ride.d,
      progress: l.state.loopProgress,
      litFor: Math.max(0, Ko - c),
      darkFor: Math.max(0, c - Ko),
      scooter: f(l.scooterAt.x, l.scooterAt.d),
      door: f(rt.door.x, o + rt.door.d),
      box: f(rt.callBox.x, o + rt.callBox.d),
      clue: l.state.seen.mirror || l.state.seen.puddle,
      codeSolved: l.state.codeSolved,
      inRoom: i.x > 8.7,
      leaving: i.x < 4 && i.d > o + 18
    };
  }
  /** 這一幀剛好跨過第 s 秒 */
  at(l) {
    return this.was < l && this.t >= l;
  }
  /** 嚇一跳：聲音、後退與緊張度；溫和模式只有輕微的緊張 */
  fright(l, i) {
    const o = this.g;
    o.gentle || (o.sound.play("sting", l), o.walker.startle()), o.tension = Kc(o.tension, o.gentle ? 2 : i);
  }
  /** 視線與目標方向的吻合程度，1 為正中央 */
  aim(l, i, o) {
    const c = this.g.world.camera, f = new b.Vector3(0, 0, -1).applyEuler(c.rotation);
    return new b.Vector3(l, i, -o).sub(c.position).normalize().dot(f);
  }
  /** 玩家行進方向，用來決定「前方」 */
  get dir() {
    return Math.cos(this.g.walker.yaw) >= 0 ? 1 : -1;
  }
  // ── 騎乘：路肩站著一個人，車燈掃過時慢慢轉頭 ──────────────────
  roadside() {
    const l = this.g, i = l.world.specter, o = Om - l.ride.d;
    this.was === 0 && (i.appear("air", 4.35, Om, -0.15, l.gentle ? 0.6 : 1, 3, l.gentle ? 1 : 0.22), i.lift(Ot)), i.motion.lookYaw = (l.gentle ? 0.4 : 1.25) * ne((24 - o) / 18), !(o > 1.2) && (i.vanish(40), i.lift(0), l.sound.play("whoosh", l.gentle ? 0.25 : 0.7, { x: 4.2, y: 1.5, d: l.ride.d }), l.gentle || l.sound.play("whisper", 0.7, { x: l.ride.x + 0.5, y: 1.5, d: l.ride.d - 0.6 }, { delay: 0.5, send: 0.1 }), this.end());
  }
  // ── 迴圈：濕手印沿著牆追上來，再超過你 ────────────────────────
  hands() {
    const l = this.g, i = l.world, o = l.gentle ? 9 : 18, c = l.gentle ? 0.34 : 0.17;
    for (this.was === 0 && (this.stare = l.walker.d); this.count < o && this.t > this.count * c; ) {
      const f = this.count++, h = this.stare + this.dir * (f * 0.62 - 3.5), m = 1.42 + Math.sin(f * 2.3) * 0.24;
      i.hands.add(h, m, Math.sin(f * 5.1) * 0.5, f % 2 === 0), l.sound.play("slap", (l.gentle ? 0.25 : 0.75) * (0.8 + f % 3 * 0.1), { x: 4.8, y: m, d: h }, { rate: 0.85 + f * 7 % 5 * 0.07, send: 0.6 });
    }
    this.at(o * c + 0.25) && (this.fright(0.2, 9), l.say("牆的另一邊……不可能有人。", 3)), i.hands.opacity = ne((13 - this.t) / 4), this.t > 13 && this.end();
  }
  // ── 迴圈：身後那台發不動的機車，自己亮了大燈 ────────────────────
  horn() {
    const l = this.g, i = l.world, o = i.specter, c = l.scooterAt, f = Math.sign(l.walker.d - c.d) || 1;
    this.was === 0 && (l.sound.play("horn", l.gentle ? 0.25 : 1, { x: c.x, y: 0.9, d: c.d + 0.5 }, { send: 0.9 }), l.gentle || (o.appear("air", c.x - 0.95, c.d + f * 1.1, f > 0 ? Math.PI : 0, 1, 12, 0.22), l.walker.startle()));
    const h = this.t < 2.6 && Math.sin(this.t * 31) * Math.sin(this.t * 9) < 0.55;
    i.scooter.setLights(h, !1, l.hazard && h), this.at(2.6) && (o.vanish(30), l.sound.play("stall", 0.5, { x: c.x, y: 0.6, d: c.d }), l.tension = Kc(l.tension, l.gentle ? 2 : 9), l.say("那台車……不是早就發不動了嗎？", 3.2)), this.t > 4 && this.end();
  }
  // ── 迴圈：燈一熄，兩側站滿了人；先背對你，再一起轉過來 ───────────
  crowd() {
    const l = this.g, i = l.world.crowd, o = l.walker;
    if (this.was === 0) {
      const c = this.dir, f = l.gentle ? 3 : 6, h = l.gentle ? 13 : 5.5;
      i.show(
        Array.from({ length: f * 2 }, (m, g) => ({
          x: (g % 2 ? 1 : -1) * (4.42 + g * 5 % 3 * 0.04),
          y: Ot,
          d: o.d + c * (h + (g >> 1) * 2.7 + g % 2 * 1.1),
          yaw: (c > 0 ? 0 : Math.PI) + Math.sin(g * 4.7) * 0.12
        }))
      ), l.sound.play(l.gentle ? "breath" : "dread", l.gentle ? 0.3 : 0.75, void 0, { send: 0.5 }), this.stare = 0;
    }
    if (!l.gentle && this.at(1.35)) {
      for (const c of i.figures) c.yaw = il(c.x, c.d, o.x, o.d);
      i.commit(), l.sound.play("clunk", 0.9, void 0, { rate: 0.6, send: 0.9 }), l.walker.startle();
    }
    l.lights.lit && (l.sound.play("crackle", l.gentle ? 0.25 : 0.7, { x: 0, y: 4.8, d: o.d }), this.fright(0.45, 14), l.say(l.gentle ? "剛才前面，好像站著人。" : "他們都不見了。……剛才，他們都在看你。", 3.6), this.end());
  }
  // ── 避難區：鎖著的防火門後，有人在撞 ─────────────────────────
  door() {
    const l = this.g, i = { x: 5.3, y: 1.3, d: l.world.codeD + rt.door.d };
    (l.gentle ? [0.1, 1.1] : [0.05, 0.42, 0.78, 2.1, 2.34, 2.58, 2.82]).forEach((c, f) => {
      this.at(c) && (l.world.refuge.rattle = l.gentle ? 0.35 : 1, l.sound.play("bang", l.gentle ? 0.22 : 0.8 + f * 0.04, i, { rate: 0.9 + f % 3 * 0.08, send: 0.8 }), !l.gentle && (f === 0 || f === 3) && l.walker.startle());
    }), this.at(3.7) && (l.gentle || l.sound.play("whisper", 0.9, i, { send: 0.5 }), l.tension = Kc(l.tension, l.gentle ? 2 : 11), l.say("門裡有人。可是這道門，是從外面鎖上的。", 3.8)), this.t > 5.5 && this.end();
  }
  // ── 避難區：緊急電話自己響了；接起來，再回頭 ────────────────────
  call(l) {
    const i = this.g, o = i.world, c = o.specter, f = i.walker, h = { x: rt.callBox.x, y: rt.callBox.y, d: o.codeD + rt.callBox.d };
    if (this.stage === 0) {
      (this.bell -= l) < 0 && (this.bell = 2.6, i.sound.play("ring", i.gentle ? 0.35 : 0.85, h, { send: 0.7 })), this.at(0.6) && i.say("緊急電話……在響。", 3), i.ui.overlay === "keypad" ? (this.stage = 1, this.t = this.was = 0) : this.t > 24 && this.end();
      return;
    }
    if (this.stage === 1) {
      if (this.at(0.7) && (i.sound.play("whisper", i.gentle ? 0.35 : 1, { x: h.x - 0.6, y: 1.6, d: h.d + 0.12 }, { send: 0.05 }), i.say(i.gentle ? "話筒裡只有很遠的風聲。" : "話筒裡是你自己的聲音：「不要回頭。」", 4)), i.ui.overlay || i.view.focus) return;
      if (i.gentle) return this.end();
      this.stage = 2, this.t = this.was = this.stare = 0, c.appear("air", 0.6, h.d - 1.2, il(0.6, h.d - 1.2, f.x, f.d), 1, 20, 0.15);
      return;
    }
    if (c.yaw = il(c.x, c.d, f.x, f.d), i.ui.overlay || i.view.focus) return this.end();
    this.aim(c.x, 1.5, c.d) > 0.86 && (this.stare += l), this.stare > 0.45 || Math.hypot(c.x - f.x, c.d - f.d) < 1.7 ? (this.fright(0.75, 13), this.end()) : this.t > 9 && this.end();
  }
  // ── 復電後：轉身要離開，門口站著人 ───────────────────────────
  doorway(l) {
    const i = this.g, o = i.world, c = o.specter, f = i.walker, h = o.codeD;
    if (this.was === 0) {
      const m = i.gentle ? 7.3 : 7.95, g = h + 25.8;
      c.appear("air", m, g, i.gentle ? Math.PI / 2 : il(m, g, f.x, f.d), i.gentle ? 0.6 : 1, 20, i.gentle ? 1 : 0.15), c.lift(Ot), c.motion.lookPitch = 0.1;
    }
    if (this.stage === 0) {
      i.gentle || (c.yaw = il(c.x, c.d, f.x, f.d)), !i.ui.overlay && !i.view.focus && this.aim(c.x, 1.7, c.d) > 0.9 && (this.stare += l), (this.stare > (i.gentle ? 0.8 : 0.6) || f.x < 9.1) && (this.stage = 1, this.t = this.was = 0, i.sound.play("crackle", i.gentle ? 0.25 : 0.9, { x: rt.roomLight.x, y: 2.5, d: h + rt.roomLight.d }), i.gentle && c.vanish(5));
      return;
    }
    this.room = this.t < 0.55 ? i.gentle ? 0.5 : 0 : 1, this.at(0.08) && !i.gentle && (c.vanish(40), this.fright(0.8, 14)), this.at(1) && i.say("門口沒有人。……剛才，有人。", 3.4), this.t > 1.4 && (c.lift(0), this.end());
  }
  // ── 走向出口：身後的燈一盞一盞熄掉，回頭看它才會停 ──────────────
  chase(l) {
    const i = this.g, o = i.world.specter, c = i.walker;
    let f = this.front;
    if (c.d < f + 2 && (f -= 6), c.x > 4.2) {
      o.vanish(8), this.front = f, i.lights.dark = f;
      return;
    }
    const h = this.aim(c.x * 0.4, 1.5, f) > 0.5;
    if (this.creep += l, this.creep > (i.gentle ? 1.7 : 1.05)) {
      const m = s4(f, c.d, i.gentle ? 17 : 8.5, h);
      if (m !== f) {
        f = m, this.creep = 0, i.sound.play("relay", i.gentle ? 0.3 : 0.75, { x: 0, y: 4.8, d: f }, { send: 0.9, rate: 0.9 }), o.lift(0);
        const g = Math.sin(f * 1.7) * 1.5;
        o.appear("air", g, f - (i.gentle ? 2.5 : 0.4), 0, i.gentle ? 0.45 : 1, 16, i.gentle ? 1 : 0.25), this.stare = 0;
      }
    }
    if (o.active) {
      o.yaw = il(o.x, o.d, c.x, c.d);
      const m = Math.hypot(o.x - c.x, o.d - c.d);
      this.stare = h ? this.stare + l : 0, m < 4.5 ? (o.vanish(30), this.fright(0.6, 8)) : this.stare > 4.5 && o.vanish(3);
    }
    this.front = f, i.lights.dark = f;
  }
  // ── 監視器：每次移開視線，畫面裡的人就更近一點 ──────────────────
  monitor() {
    const l = this.g;
    if (l.state.phase !== "power" && l.state.phase !== "exit") return;
    const i = l.world.codeD;
    if (l.walker.x < 8.4) return;
    const o = this.aim(Ni.x, Ni.y, i + Ni.d);
    o > 0.88 ? this.looked = !0 : o < 0.6 && this.looked && (this.looked = !1, this.feed = Math.min(l.gentle ? 2 : 4, this.feed + 1), l.world.refuge.setFeed(this.feed), l.sound.play("tick", 0.25, { x: Ni.x, y: Ni.y, d: i + Ni.d }, { rate: 0.6 }));
  }
}
const lg = "xinhai-tunnel:settings";
function mf() {
  return window.matchMedia ? window.matchMedia("(pointer: coarse)").matches : navigator.maxTouchPoints > 1;
}
function u4() {
  const r = { scare: "standard", muted: !1, quality: mf() ? "low" : "mid", sensitivity: 1 };
  try {
    const l = JSON.parse(localStorage.getItem(lg) ?? "{}");
    return {
      scare: l.scare === "gentle" ? "gentle" : r.scare,
      muted: l.muted === !0,
      quality: l.quality && ["low", "mid", "high"].includes(l.quality) ? l.quality : r.quality,
      sensitivity: typeof l.sensitivity == "number" ? Math.min(2, Math.max(0.4, l.sensitivity)) : 1
    };
  } catch {
    return r;
  }
}
function c4(r) {
  try {
    localStorage.setItem(lg, JSON.stringify(r));
  } catch {
  }
}
const f4 = 4.42, h4 = -3.66, Nm = { from: 20.35, to: 21.85 };
function d4(r, l) {
  return Vm.some((i) => r >= i.x0 && r <= i.x1 && l >= i.d0 && l <= i.d1) ? !ky.some((i) => r > i.x0 && r < i.x1 && l > i.d0 && l < i.d1) : !1;
}
function Ci(r, l, i) {
  if (i < r.from || i > r.to || r.scooter && Math.abs(l - r.scooter.x) < 0.52 && Math.abs(i - r.scooter.d) < 1.12 || r.console !== null && l > 3.72 && Math.abs(i - r.console) < 0.72) return !1;
  if (l >= h4 && l <= f4) return !0;
  if (r.refuge === null || !r.doorOpen || l < 0) return !1;
  const o = i - r.refuge;
  return l <= 5.3 ? o > Nm.from && o < Nm.to : d4(l, o);
}
function m4(r, l, i, o, c) {
  if (!Ci(r, l, i))
    for (let f = 0.1; f < 2.4; f += 0.1)
      for (let h = 0; h < 16; h++) {
        const m = h / 16 * Math.PI * 2, g = l + Math.cos(m) * f, x = i + Math.sin(m) * f;
        if (Ci(r, g, x)) return { x: g, d: x };
      }
  return Ci(r, l + o, i + c) ? { x: l + o, d: i + c } : Ci(r, l + o, i) ? { x: l + o, d: i } : Ci(r, l, i + c) ? { x: l, d: i + c } : { x: l, d: i };
}
const g4 = (r) => Math.abs(r) > qn ? Ot : 0;
function zm(r, l, i, o) {
  const c = 1.6 + 4.3 * Math.sqrt(Math.max(0, 1 - (l / 4.75) ** 2));
  if (Math.abs(l) < 4.72 && o < c) return !0;
  if (r.refuge === null || !r.doorOpen || o > 2.55) return !1;
  const f = i - r.refuge;
  return l > 0 && l <= 5.4 ? f > 20.15 && f < 22.05 : Vm.some((h) => l >= h.x0 - 0.1 && l <= h.x1 + 0.1 && f >= h.d0 - 0.1 && f <= h.d1 + 0.1);
}
class p4 {
  constructor(l) {
    this.g = l;
  }
  react(l) {
    const i = this.g.world, o = this.g.sound, c = { x: rt.callBox.x, y: 1.5, d: i.codeD + rt.callBox.d }, f = { x: rt.panel.x, y: rt.panel.y, d: i.codeD + rt.panel.d };
    switch (l.type) {
      case "item":
        o.play(l.item === "sheet" ? "paper" : "clunk", 0.6), this.g.toast(`取得「${qr[l.item].name}」`), (l.item === "sheet" || l.item === "amulet") && this.g.openBag(l.item);
        break;
      case "phoneOn":
        i.items.setPhonePower(!0), i.items.mesh.phone.visible = !0, o.play("chime", 0.5), this.g.setTorch(!0), this.g.close(), this.g.lights.set("loop"), this.g.foot.loopChunk = Math.floor(this.g.walker.d / gt), this.g.say("手機亮了。時間還是 02:44。", 4), this.g.after(4.6, () => this.g.say("牆上那張「夜間巡檢須知」，剛才有嗎？", 4));
        break;
      case "loop":
        l.ok && (o.play("chime", 0.45, void 0, { send: 0.8 }), l.progress < Fc ? this.g.toast(`隧道鬆動了一點（${l.progress}／${Fc}）`) : this.collapse());
        break;
      case "seen":
        o.play("chime", 0.35), this.g.toast(l.where === "puddle" ? `水裡寫著「${this.g.clues.puddleDigits}」` : `背後寫著「${this.g.clues.mirrorDigits}」`);
        break;
      case "codeOk":
        o.play("relay", 0.9, c), o.play("metal", 0.6, { x: 5, y: 1.2, d: i.codeD + 21 }, { delay: 0.5 }), this.g.after(0.9, () => this.g.close()), this.g.say("話筒裡有人喘著氣說：「門開了。保險絲，在下面。」", 4.5);
        break;
      case "fuseIn":
        o.play("clunk", 0.9, f), this.g.toast("保險絲裝好了，迴路可以復電");
        break;
      case "breaker":
        o.play("relay", l.ok ? 0.8 : 1, f, { rate: l.ok ? 1 : 0.7 }), l.ok || (o.play("crackle", 0.9, f), this.g.toast("次序不對，全部跳脫了"));
        break;
      case "powerOn":
        this.g.lights.set("full"), i.fog = 0.017, o.play("relay", 1, f), o.play("metal", 0.5, { x: 0, y: 5, d: i.codeD + 39 }, { delay: 0.6 }), this.g.after(1.1, () => this.g.close()), this.g.say("抽風機轉起來了。霧，正在散。", 4);
        break;
      case "amuletHung":
        o.play("clunk", 0.4), o.play("chime", 0.35), this.g.toast("平安符掛在閘門邊，輕輕晃著");
        break;
      case "wrong":
        this.g.addTension(ey[l.what] * (this.g.gentle ? 0.5 : 1)), l.what !== "loop" && o.play("error", 0.6), this.g.gentle || this.g.walker.startle(), this.g.haunt.angry = !0;
        break;
      case "ending":
        this.g.finale();
        break;
    }
  }
  /** 迴圈瓦解：在全黑中把避難區接到玩家前方 */
  collapse() {
    const l = this.g.world;
    this.g.busy = !0, this.g.lights.set("blackout"), this.g.torchOk = !1, this.g.sound.play("relay", 1), this.g.sound.play("whoosh", 0.9, void 0, { send: 0.9 }), this.g.say("燈，全熄了。", 2), this.g.fadeTo(1, 1.7), this.g.after(1.1, () => {
      const i = this.g.walker, o = Math.floor(i.d / gt);
      let c = i.d - o * gt;
      Math.cos(i.yaw) < 0 && (c = gt - c, i.x = -i.x, i.yaw += Math.PI, i.body += Math.PI), i.x = Math.max(-3.4, Math.min(3.4, i.x)), i.d = o * gt + Math.min(c, gt - 8);
      const f = o + 1;
      Object.assign(l.layout, { first: o - 4, last: f + 1, loopFrom: 0, loopTo: 0, code: f }), this.g.lights.base = f * 8, this.g.scooterAt = { x: 2.55, d: f * gt + 19.2 }, this.g.motor.parkScooter(), l.fog = 0.034, l.specter.vanish(30);
    }), this.g.after(2.3, () => {
      this.g.lights.set("dim"), this.g.torchOk = !0, this.g.fadeTo(0, 0.7), this.g.busy = !1, this.g.say("這一段，跟剛才不一樣。", 4);
    });
  }
  faint() {
    this.g.busy || (this.g.busy = !0, this.g.close(), this.g.fadeTo(1, 2.2), this.g.sound.play("sting", this.g.gentle ? 0.15 : 0.5), this.g.after(1, () => {
      this.g.act({ type: "faint" }), this.g.tension = P3;
      const l = this.g.world, i = this.g.walker;
      this.g.state.phase === "loop" ? i.x = 0 : this.g.state.phase === "exit" ? Object.assign(i, { x: 0, d: l.codeD + 30, yaw: 0 }) : this.g.state.phase !== "breakdown" && Object.assign(i, { x: -0.5, d: l.codeD + 4, yaw: 0 }), l.specter.vanish(30);
    }), this.g.after(2.2, () => {
      this.g.fadeTo(0, 0.8), this.g.busy = !1, this.g.say("你靠著牆醒來。不知道過了多久。", 4);
    }));
  }
}
class y4 {
  constructor(l) {
    this.value = l;
  }
  listeners = /* @__PURE__ */ new Set();
  get = () => this.value;
  subscribe = (l) => (this.listeners.add(l), () => this.listeners.delete(l));
  set(l) {
    Object.keys(l).every((o) => Object.is(this.value[o], l[o])) || (this.value = { ...this.value, ...l }, this.listeners.forEach((o) => o()));
  }
}
const Cm = 1.75, Rm = 3.5, Uo = (r) => Math.atan2(Math.sin(r), Math.cos(r));
class v4 {
  x = 0;
  d = 0;
  y = 0;
  yaw = 0;
  pitch = 0;
  body = 0;
  speed = 0;
  shock = 0;
  crouch = 0;
  torch = !1;
  touch = null;
  motion = kl();
  /** 光源位置與方向（隧道座標） */
  lightFrom = new b.Vector3();
  lightDir = new b.Vector3(0, 0, -1);
  vx = 0;
  vd = 0;
  back = 2.4;
  step = 0;
  onStep = () => {
  };
  look(l, i, o) {
    this.yaw = Uo(this.yaw - l * o), this.pitch = Math.max(-1.32, Math.min(1.2, this.pitch - i * o));
  }
  startle() {
    this.shock = 1;
  }
  update(l, i, o, c, f) {
    const h = o ? Rm : Cm, m = Math.cos(this.yaw), g = Math.sin(this.yaw), x = this.shock > 0.35 ? -1.5 * this.shock : 0, y = i.y * (i.y < 0 ? 0.7 : 1) * h + x, p = i.x * 0.85 * h;
    this.vx = $t(this.vx, -g * y + m * p, 9, l), this.vd = $t(this.vd, m * y + g * p, 9, l);
    const w = m4(c, this.x, this.d, this.vx * l, this.vd * l), A = l > 0 ? Math.hypot(w.x - this.x, w.d - this.d) / l : 0;
    this.x = w.x, this.d = w.d, this.speed = $t(this.speed, Math.min(A, Rm * 1.1), 12, l), this.y = $t(this.y, g4(this.x), 14, l), this.shock = Math.max(0, this.shock - l * 0.95);
    const M = this.speed > 0.25, E = i.y < -0.1 || x < 0 ? -1 : 1, S = Math.atan2(i.x * E, Math.abs(i.y) + 1e-3), O = this.yaw - (M ? Math.max(-0.95, Math.min(0.95, S)) : 0);
    (M || !f) && (this.body += Uo(O - this.body) * (1 - Math.exp(-(f ? 9 : 16) * l))), this.body = Uo(this.body);
    const U = this.motion;
    U.mode = M ? "walk" : "stand", U.speed = this.speed, U.forward = E, U.lookYaw = Math.max(-1.1, Math.min(1.1, Uo(this.yaw - this.body))), U.lookPitch = Math.max(-0.8, Math.min(0.7, this.pitch)), U.shock = Math.min(1, this.shock * 1.4), U.torch = this.torch, U.crouch = this.crouch, U.touch = this.touch;
  }
  /** 腳步聲跟著步態相位，左右腳各一次 */
  footfall(l) {
    const i = Math.floor(l.stepPhase * 2);
    i !== this.step && this.speed > 0.4 && this.onStep(this.speed > 2.4), this.step = i;
  }
  camera(l, i, o, c) {
    const f = new b.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    if (o) {
      const h = new b.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), m = new b.Vector3(this.x, this.y + 1.5 - this.crouch * 0.4, -this.d);
      let g = 0.46;
      for (; g > 0.05 && !zm(i, m.x + h.x * g, -(m.z + h.z * g), m.y); ) g -= 0.08;
      m.addScaledVector(h, g);
      let x = 0.35;
      for (; x < 2.35; x += 0.12) {
        const y = m.clone().addScaledVector(f, -(x + 0.18));
        if (y.y < 0.18 || !zm(i, y.x, -y.z, y.y)) break;
      }
      this.back = x < this.back ? x : $t(this.back, x, 4, c), l.position.copy(m).addScaledVector(f, -this.back);
    } else {
      const h = ne(this.speed / Cm), m = this.phase * Math.PI * 2, g = ne(-this.pitch / 1.2), x = 0.085 + g * 0.1;
      l.position.set(
        this.x - Math.sin(this.body) * x + Math.cos(this.yaw) * Math.sin(m) * 0.012 * h,
        this.y + 1.61 - g * 0.05 + Math.cos(m * 2) * 0.014 * h - this.crouch * 0.42 - this.shock * 0.04,
        -this.d - Math.cos(this.body) * x
      );
    }
    l.rotation.set(this.pitch, this.yaw, 0, "YXZ"), this.back = Math.max(0.35, this.back);
  }
  phase = 0;
  /** 第一人稱時把手機固定在視野右下；要在角色姿勢更新前呼叫 */
  holdPhone(l, i) {
    if (i || !this.torch) {
      this.motion.hand = null;
      return;
    }
    const o = new b.Quaternion().setFromEuler(new b.Euler(this.pitch * 0.92, this.yaw, 0, "YXZ")), c = new b.Vector3(0.175, -0.235, -0.4).applyQuaternion(o).add(l.position), f = new b.Quaternion().setFromAxisAngle(new b.Vector3(0, 1, 0), -this.body);
    c.sub(new b.Vector3(this.x, this.y, -this.d)).applyQuaternion(f), this.motion.hand = { p: c, r: f.multiply(o).multiply(Po.HOLD) };
  }
  aimLight(l, i) {
    const o = Math.max(-0.75, Math.min(0.75, Uo(this.yaw - this.body))), c = this.body + o, f = new b.Vector3(-Math.sin(c) * Math.cos(this.pitch), Math.sin(this.pitch) - 0.03, -Math.cos(c) * Math.cos(this.pitch)).normalize();
    this.lightDir.copy(f), l.getWorldPosition(this.lightFrom), i.worldToLocal(this.lightFrom), this.lightFrom.addScaledVector(f, 0.05), this.lightFrom.y += 0.05;
  }
}
const x4 = 15, b4 = () => new Promise((r) => setTimeout(r, 0));
class w4 {
  constructor(l, i) {
    this.platform = i, this.stage = document.createElement("div"), this.stage.className = "xh-stage", this.stage.tabIndex = -1, l.append(this.stage);
    const o = u4();
    i.muted && (o.muted = i.muted()), this.store = new y4({
      screen: "loading",
      picture: "ok",
      loading: { p: 0, label: "準備中" },
      overlay: null,
      paused: !1,
      objective: sm(this.state, this.clues),
      state: this.state,
      breakers: [],
      tension: 0,
      prompt: null,
      toast: null,
      caption: "",
      selected: null,
      hintTier: 0,
      riding: !0,
      third: !1,
      torch: !1,
      touch: mf(),
      dial: "",
      dialBad: 0,
      time: "00:00",
      settings: o,
      best: i.best(),
      result: null
    }), this.sound.setMuted(o.muted), this.input = new yv(this.stage), this.input.onKey = (c) => this.key(c), this.input.onUnlock = () => {
      this.ui.screen !== "play" || this.ui.overlay || this.ui.paused || (this.open("menu"), this.unlockedAt = performance.now());
    }, this.input.onDrag = (c, f) => this.ui.overlay !== "bag" ? !1 : (this.inspector?.drag(c, f), !0), this.stage.addEventListener("wheel", (c) => this.inspector?.wheel(c.deltaY), { passive: !0 }), this.walker.onStep = (c) => this.ambience.step(c), this.size = new ResizeObserver(() => this.resize()), this.size.observe(this.stage);
  }
  store;
  sound = new sy();
  lights = new e4();
  walker = new v4();
  world = null;
  state = qc();
  clues = nm(1);
  ride = Ur(-46);
  riding = !0;
  engineOn = !0;
  hazard = !1;
  tension = 0;
  time = 0;
  elapsed = 0;
  scooterAt = { x: 1.7, d: -46 };
  input;
  motor = new uv(this);
  foot = new hv(this);
  view = new rv(this);
  reflections = new n4(this);
  story = new p4(this);
  haunt = new gv(this);
  scares = new r4(this);
  ambience = new Gy(this);
  inspector = null;
  cinema = null;
  stage;
  canvas = null;
  timers = [];
  stuck = 0;
  fade = 1;
  exposure = 2.1;
  fadeGoal = 0;
  fadeRate = 1.2;
  raf = 0;
  last = 0;
  unlockedAt = -1e9;
  toastId = 0;
  captionEnd = 0;
  torchOk = !0;
  busy = !1;
  loading = 0;
  waiting = 0;
  /** 每次中斷或換局就加一，讓還在進行的恢復作廢 */
  outage = 0;
  disposed = !1;
  size;
  get ui() {
    return this.store.get();
  }
  get gentle() {
    return this.ui.settings.scare === "gentle";
  }
  get viewYaw() {
    return this.world?.camera.rotation.y ?? 0;
  }
  get viewPitch() {
    return this.world?.camera.rotation.x ?? 0;
  }
  // ── 載入與重新開始 ────────────────────────────────────────────
  async load(l = !1, i = Math.random() * 2147483647 | 0) {
    const o = ++this.loading;
    cancelAnimationFrame(this.raf), this.unwatch(), this.store.set({ screen: "loading", picture: "ok", loading: { p: 0, label: "混凝土與鏽蝕" }, overlay: null, paused: !1, result: null, caption: "", toast: null, prompt: null }), this.world?.dispose(), this.world = null, this.canvas?.remove(), this.canvas = document.createElement("canvas"), this.canvas.className = "xh-canvas", this.stage.append(this.canvas), this.clues = nm(i), this.state = qc();
    try {
      const c = async (h, m) => {
        if (this.store.set({ loading: { p: h, label: m } }), await b4(), o !== this.loading || this.disposed) throw new Error("cancelled");
      };
      await c(0.01, "混凝土與鏽蝕");
      const f = await hf.create(this.canvas, yy[this.ui.settings.quality], this.clues, c);
      if (o !== this.loading || this.disposed) {
        f.dispose();
        return;
      }
      this.world = f, f.lamp = this.lights.at, this.inspector = new xv(f.items, f.scene.environment), this.canvas.addEventListener("webglcontextlost", this.lost), this.canvas.addEventListener("webglcontextrestored", this.restored), f.pipe.lost && this.lost(), this.resize(), this.reset(), this.motor.titleCamera(0), this.advance(0), f.warm(!0), f.render(0, !0), f.warm(!1), this.inspector.show("phone"), this.inspector.render(f.pipe.renderer, 0, this.stage.clientWidth || 1, this.stage.clientHeight || 1), this.inspector.show(null), await c(1, "完成"), this.store.set({ screen: "title" }), this.input.enabled = !0, this.loop(), l && this.begin();
    } catch (c) {
      if (o !== this.loading || this.disposed) return;
      console.warn("[xinhai-tunnel] 無法啟動 3D 場景", c), this.store.set({ screen: "failed" });
    }
  }
  /** 顯示卡重新啟動或畫面被瀏覽器收回：時間停住，等畫面回來再接著玩 */
  lost = (l) => {
    if (l?.preventDefault(), this.disposed || !this.world) return;
    this.outage++, cancelAnimationFrame(this.raf), this.sound.setRunning(!1), this.store.set({ picture: "waiting" });
    const i = document.activeElement;
    i instanceof HTMLElement && this.stage.parentElement?.contains(i) && i.blur(), clearInterval(this.waiting);
    let o = 0;
    this.waiting = window.setInterval(() => {
      document.hidden || ++o < x4 || (clearInterval(this.waiting), this.store.set({ picture: "dead" }));
    }, 1e3);
  };
  restored = async () => {
    const l = this.world;
    if (this.disposed || !l || !this.inspector || l.pipe.lost || this.ui.screen === "ended") return;
    const i = ++this.outage, o = () => i === this.outage && !l.pipe.lost;
    clearInterval(this.waiting), this.store.set({ picture: "waiting" });
    try {
      if (!await l.relight(this.time, this.inspector, o)) return;
    } catch (h) {
      if (!o()) return;
      console.warn("[xinhai-tunnel] 無法恢復 3D 畫面", h), this.store.set({ picture: "dead" });
      return;
    }
    this.input.takeLook(), this.store.set({ picture: "ok" }), this.draw();
    const { screen: c, paused: f } = this.ui;
    c === "title" ? this.loop() : (c === "play" || c === "cinema") && !f && this.run();
  };
  /** 不再理會目前這塊畫布 */
  unwatch() {
    this.outage++, clearInterval(this.waiting), this.canvas?.removeEventListener("webglcontextlost", this.lost), this.canvas?.removeEventListener("webglcontextrestored", this.restored);
  }
  run() {
    this.sound.unlock(), this.sound.setRunning(!0), this.loop();
  }
  /** 回到剛進隧道前的狀態 */
  reset() {
    const l = this.world;
    this.timers = [], this.cinema = null, this.state = qc(), this.ride = Ur(-46), this.riding = !0, this.engineOn = !0, this.hazard = !1, this.tension = 0, this.elapsed = 0, this.view.focus = this.view.lastFocus = null, this.view.focusK = this.stuck = 0, this.motor.lookYaw = this.motor.lookPitch = 0, this.reflections.seeing = { puddle: 0, mirror: 0 }, this.torchOk = !0, this.busy = !1, this.lights.set("steady"), this.lights.base = -1, Object.assign(l.layout, { first: 0, last: 999, loopFrom: 8, loopTo: 999, code: 9999 }), l.fog = 0.024, l.dawn = l.fan = 0, l.ambient = 1, l.items.mesh.phone.visible = !1, l.items.setPhonePower(!1), l.blink = null, this.motor.mountScooter(), this.haunt.reset(), this.scares.reset(), this.fade = 1, this.fadeGoal = 0, this.sync(), this.store.set({ tension: 0, riding: !0, torch: !1, dial: "", time: "00:00", hintTier: 0, selected: null, best: this.platform.best() });
  }
  begin() {
    this.ui.screen !== "title" || this.ui.picture !== "ok" || (this.sound.unlock(), this.sound.setRunning(!0), this.ride = Ur(-46), this.fade = 1, this.fadeGoal = 0, this.fadeRate = 0.7, this.store.set({ screen: "play" }), this.say("凌晨，雨。抄近路回家，穿過隧道就到了。", 4.5), this.after(5, () => this.riding && this.toast(this.ui.touch ? "按住「油門」前進，左側搖桿轉向" : "按住 W 加油門，A／D 傾身轉向")));
  }
  // ── 規則 ─────────────────────────────────────────────────────
  act(l) {
    const { state: i, events: o } = $3(this.state, l, this.clues);
    if (i !== this.state) {
      this.state = i, this.stuck = 0, this.sync();
      for (const c of o) this.story.react(c);
      this.platform.progress?.(F2(this.state, this.elapsed).total);
    }
  }
  sync() {
    const l = this.state, i = sm(l, this.clues), o = i.id !== this.ui.objective.id;
    this.store.set({ state: l, breakers: l.breakers, objective: i, ...o ? { hintTier: 0 } : {} });
    const c = this.world;
    if (!c) return;
    const f = c.items.mesh;
    f.powerbank.visible = l.phase === "breakdown" ? !l.items.includes("powerbank") && l.seatOpen : !1;
    const h = l.phase !== "ride" && l.phase !== "breakdown" && l.phase !== "loop";
    f.sheet.visible = h && !l.items.includes("sheet"), f.amulet.visible = l.amuletHung || h && !l.items.includes("amulet"), (l.amuletHung ? c.gate.hook : c.scooter.charm).add(f.amulet), f.fuse.visible = l.fuseIn || !l.items.includes("fuse"), (l.fuseIn ? c.refuge.fuseSlot : c.refuge.fuseShelf).add(f.fuse), c.scooter.seatOpen = l.seatOpen && l.phase === "breakdown" ? 1 : 0, c.refuge.doorOpen = c.refuge.lidOpen = l.codeSolved ? 1 : 0, c.refuge.setBreakers(l.breakers);
  }
  addTension(l) {
    this.tension = Math.min(Br, this.tension + l);
  }
  finale() {
    this.close(), this.input.unlock(), this.store.set({ screen: "cinema", prompt: null, toast: null }), this.tension = 0, this.scares.stop(), this.cinema = new sv(this, this.state.ending);
  }
  skip() {
    this.cinema?.skip();
  }
  finish() {
    this.cinema = null;
    const { total: l, lines: i } = F2(this.state, this.elapsed), o = this.platform.submit(l, m3(this.state, this.elapsed));
    this.sound.setRunning(!1), cancelAnimationFrame(this.raf), this.store.set({ screen: "ended", caption: "", best: Math.max(l, this.platform.best()), result: { ending: this.state.ending, total: l, lines: i, seconds: this.elapsed, newBest: o } });
  }
  // ── 介面操作 ──────────────────────────────────────────────────
  key(l) {
    const i = this.ui;
    if (l === "mute") return this.setSettings({ muted: !i.settings.muted });
    if (i.picture === "ok") {
      if (i.screen === "title" && l === "use") return this.begin();
      if (i.screen === "cinema" && (l === "use" || l === "back")) return this.skip();
      if (i.screen === "play" && !(l === "back" && performance.now() - this.unlockedAt < 250)) {
        if (l === "back") return i.overlay || this.view.focus ? this.close() : this.open("menu");
        if (!i.paused) {
          if (l === "bag") return i.overlay === "bag" ? this.close() : this.openBag();
          if (l === "hint") return i.overlay === "hint" ? this.close() : this.open("hint");
          if (l === "view") return this.toggleView();
          if (l === "torch") return this.toggleTorch();
          l === "use" && this.use();
        }
      }
    }
  }
  toggleView() {
    this.store.set({ third: !this.ui.third }), this.world?.rider.setHeadHidden(!this.ui.third);
  }
  toggleTorch() {
    if (!this.state.phoneOn) {
      this.riding || this.toast("手機沒電，亮不起來");
      return;
    }
    this.setTorch(!this.ui.torch), this.sound.play("tick", 0.5);
  }
  setTorch(l) {
    this.store.set({ torch: l }), this.walker.torch = l;
  }
  open(l) {
    this.ui.screen !== "play" || this.busy || (this.input.unlock(), this.input.release(), this.store.set({ overlay: l, prompt: null }), l === "menu" && this.pause());
  }
  openBag(l) {
    this.open("bag"), this.ui.overlay === "bag" && this.select(l ?? this.ui.selected ?? this.state.items[this.state.items.length - 1] ?? null);
  }
  select(l) {
    const i = l && this.state.items.includes(l) ? l : this.state.items[0] ?? null;
    this.store.set({ selected: i }), this.inspector?.show(i);
  }
  flipItem() {
    this.inspector?.flip(), this.sound.play("paper", 0.3);
  }
  close() {
    const l = this.ui.overlay === "menu";
    this.store.set({ overlay: null, dial: "" }), this.inspector?.show(null), this.view.focus = null, l && this.resume();
  }
  use() {
    if (this.ui.overlay || this.busy || this.riding) return;
    if (this.view.focus) {
      this.view.focus = null;
      return;
    }
    const l = this.foot.spot;
    if (l)
      switch (this.foot.reach(l), l.id) {
        case "seat":
          return this.sound.play("clunk", 0.8, { x: l.x, y: 0.8, d: l.d }), this.act({ type: "openSeat" });
        case "bag":
          return this.openBag("phone");
        case "notice":
          return this.view.focusOn("notice", l), this.open("notice");
        case "sheet":
        case "fuse":
        case "amulet":
          return this.act({ type: "take", item: l.id });
        case "puddle":
        case "mirror":
          return this.view.focusOn(l.id, l);
        case "keypad":
          return this.view.focusOn("keypad", l), this.open("keypad");
        case "panel":
          return this.state.fuseIn ? (this.view.focusOn("panel", l), this.open("panel")) : this.state.items.includes("fuse") ? this.act({ type: "installFuse" }) : (this.sound.play("clunk", 0.5), this.toast("保險絲座是空的。通話箱下層好像有備品"));
        case "console":
          return this.view.focusOn("console", l), this.open("console");
      }
  }
  dialKey(l) {
    if (this.ui.overlay !== "keypad" || this.state.codeSolved || this.ui.picture !== "ok") return;
    const i = { x: rt.callBox.x, y: 1.5, d: this.world.codeD + rt.callBox.d };
    if (this.sound.play("beep", 0.4, i, { rate: 0.85 + (Number(l) || 0) * 0.045 }), l === "back") return this.store.set({ dial: this.ui.dial.slice(0, -1) });
    const o = (this.ui.dial + l).slice(0, 4);
    this.store.set({ dial: o }), !(o.length < 4) && this.after(0.35, () => {
      this.ui.dial === o && (this.act({ type: "dial", code: o }), this.state.codeSolved || this.store.set({ dial: "", dialBad: this.ui.dialBad + 1 }));
    });
  }
  flipBreaker(l) {
    this.act({ type: "breaker", id: l });
  }
  breakerName(l) {
    return sf[l];
  }
  setTime(l) {
    this.store.set({ time: l }), this.world?.gate.setTime(l, !1), this.sound.play("tick", 0.6, { x: 4.4, y: 1.2, d: this.consoleD });
  }
  confirmTime() {
    const l = this.ui.time === this.clues.shiftTime || this.ui.time === "02:44";
    this.world?.gate.setTime(this.ui.time, l), this.act({ type: "setTime", time: this.ui.time }), this.state.phase !== "ended" && this.toast("閘門沒有反應。這不是離開的時間");
  }
  hangAmulet() {
    this.act({ type: "hangAmulet" });
  }
  combine(l, i) {
    this.act({ type: "combine", a: l, b: i });
  }
  nextHint() {
    const l = this.ui.hintTier + 1;
    l > 3 || (this.act({ type: "hint", tier: l }), this.store.set({ hintTier: l }));
  }
  setSettings(l) {
    const i = { ...this.ui.settings, ...l };
    i.muted !== this.ui.settings.muted && this.platform.setMuted?.(i.muted), this.store.set({ settings: i }), c4(i), this.sound.setMuted(i.muted);
  }
  /** 外層切換音效後跟著改變 */
  followMute(l) {
    l !== this.ui.settings.muted && (this.store.set({ settings: { ...this.ui.settings, muted: l } }), this.sound.setMuted(l));
  }
  /** 有外層排行榜時回傳送出成績的動作，單機版為 null */
  get settle() {
    return this.platform.settle ?? null;
  }
  toast(l) {
    const i = ++this.toastId;
    this.store.set({ toast: { id: i, text: l } }), this.after(3.4, () => this.ui.toast?.id === i && this.store.set({ toast: null }));
  }
  say(l, i) {
    this.store.set({ caption: l }), this.captionEnd = this.time + i;
  }
  after(l, i) {
    this.timers.push({ at: this.time + l, fn: i });
  }
  fadeTo(l, i) {
    this.fadeGoal = l, this.fadeRate = i;
  }
  // ── 暫停與生命週期 ─────────────────────────────────────────────
  pause() {
    this.ui.paused || this.ui.screen !== "play" && this.ui.screen !== "cinema" || (this.input.unlock(), this.input.release(), this.sound.setRunning(!1), cancelAnimationFrame(this.raf), this.store.set({ paused: !0 }));
  }
  resume() {
    this.ui.paused && (this.ui.overlay === "menu" && this.store.set({ overlay: null }), this.store.set({ paused: !1 }), this.ui.picture === "ok" && this.run());
  }
  loop() {
    if (cancelAnimationFrame(this.raf), this.ui.picture !== "ok") return;
    this.last = performance.now();
    const l = (i) => {
      this.raf = requestAnimationFrame(l);
      const o = i - this.last;
      this.last = i, this.advance(Math.min(0.05, Math.max(0, o / 1e3))), this.world?.pipe.adapt(o), this.draw();
    };
    this.raf = requestAnimationFrame(l);
  }
  resize() {
    const l = this.stage.clientWidth, i = this.stage.clientHeight;
    !l || !i || (this.world?.resize(l, i), this.world && this.ui.screen !== "loading" && this.draw());
  }
  dispose() {
    this.disposed = !0, this.loading++, cancelAnimationFrame(this.raf), this.size.disconnect(), this.input.dispose(), this.sound.dispose(), this.unwatch(), this.world?.dispose(), this.world = null, this.stage.remove();
  }
  // ── 每幀 ─────────────────────────────────────────────────────
  /** 推進遊戲；測試時也可以直接呼叫而不必等畫面 */
  advance(l) {
    const i = this.world;
    if (!i) return;
    this.time += l, this.lights.time = this.time;
    const o = this.timers.filter((y) => y.at <= this.time);
    this.timers = this.timers.filter((y) => y.at > this.time), o.forEach((y) => y.fn()), this.ui.caption && this.time > this.captionEnd && this.store.set({ caption: "" });
    const c = i.pipe.post, f = this.ui.screen;
    if (f === "title" || f === "loading") this.motor.titleCamera(l);
    else if (f === "play") {
      this.elapsed += l, this.riding ? this.motor.rideTick(l) : this.foot.footTick(l), this.scares.update(l), this.haunt.update(l), this.updateTension(l), this.fade += Math.sign(this.fadeGoal - this.fade) * Math.min(Math.abs(this.fadeGoal - this.fade), this.fadeRate * l), c.fade = this.fade, c.fadeColor.setRGB(0, 0, 0);
      const y = Jt(18, -14, -i.camera.position.z), p = this.lights.mode === "dead" ? 0.75 : this.lights.mode === "dim" ? 0.45 : this.lights.lit ? 0 : 0.6;
      this.exposure = $t(this.exposure, 1.4 + y * 0.7 + (y > 0 ? 0 : p), 1.6, l), c.exposure = this.exposure;
    } else if (this.cinema?.update(l)) return this.finish();
    const h = this.lights.mode === "blackout" ? 0 : this.lights.mode === "dead" || this.lights.mode === "dim" ? 0.4 : this.lights.lit ? 1 : 0.24;
    i.ambient = h, i.fan = $t(i.fan, this.state.powerOn && f !== "cinema" ? 1 : 0, 0.7, l);
    const m = i.camera.position, g = this.state.phase === "code" || this.state.phase === "power" ? 0.42 * this.lights.coldLevel : this.state.powerOn ? 1 : 0;
    i.refuge.setBeacon(this.state.codeSolved ? "green" : "red", this.time), i.update(this.time, l, -m.z, g * this.scares.room, this.state.breakers), this.reflections.signs(), this.reflections.watch(l);
    const x = ne((this.tension - 25) / 75) * (this.gentle ? 0.45 : 1);
    if (c.tension = $t(c.tension, x, 4, l), c.aberration = x * x * 0.022 + (this.gentle ? 0 : this.walker.shock * 0.016), c.blur = $t(c.blur, this.ui.overlay === "bag" ? 0.012 : 0, 9, l), f === "play") {
      const y = (x * x * 45e-4 + (this.gentle ? 0 : this.walker.shock * 0.012)) * (this.ui.overlay ? 0.3 : 1);
      i.camera.rotation.x += Math.sin(this.time * 31) * y, i.camera.rotation.y += Math.sin(this.time * 27 + 1) * y, i.camera.rotation.z += Math.sin(this.time * 23 + 2) * y * 0.7;
    }
    (f === "play" || f === "cinema") && this.ambience.update(l);
  }
  draw() {
    const l = this.world;
    if (!l || this.ui.picture !== "ok") return;
    const i = l.camera.position;
    l.render(this.time, i.x < 6.2), this.ui.overlay === "bag" && this.inspector?.render(l.pipe.renderer, 1 / 60, this.stage.clientWidth, this.stage.clientHeight);
  }
  // ── 騎乘 ─────────────────────────────────────────────────────
  // ── 徒步 ─────────────────────────────────────────────────────
  get consoleD() {
    return this.world.gateD - Jr.CONSOLE.z;
  }
  // ── 迴圈 ─────────────────────────────────────────────────────
  // ── 倒影線索 ──────────────────────────────────────────────────
  updateTension(l) {
    if (this.riding || this.busy) return;
    if (this.tension >= Br) return this.story.faint();
    this.stuck += l;
    const i = this.walker;
    this.tension = ty(this.tension, {
      dt: l,
      gentle: this.gentle,
      lit: this.state.phase === "breakdown" || this.lights.lit || this.ui.torch,
      presence: this.world.specter.seen === "air" ? this.world.specter.presence(i.x, i.d) : 0,
      stuck: this.stuck,
      safe: !!this.ui.overlay || this.state.phase === "breakdown"
    });
    const o = Math.round(this.tension);
    o !== this.ui.tension && this.store.set({ tension: o }), this.tension >= Br && this.story.faint();
  }
  /** 供測試確認角色沒有卡進牆裡 */
  get clear() {
    return Ci(this.foot.space(), this.walker.x, this.walker.d);
  }
}
function M4(r, l) {
  const i = document.createElement("div");
  i.className = `xh${mf() ? " touch" : ""}`, r.append(i);
  const o = new w4(i, l), c = document.createElement("div");
  i.append(c);
  const f = d3.createRoot(c);
  return f.render(/* @__PURE__ */ z.jsx(J3, { game: o })), {
    game: o,
    unmount() {
      o.dispose(), f.unmount(), i.remove();
    }
  };
}
const S4 = 14;
function E4(r, l) {
  let i = null, o = 0;
  const c = () => {
    clearTimeout(o);
    const y = i;
    i = null, y?.();
  }, f = {
    best: () => r.getHighScore?.() ?? 0,
    submit: (y, p) => {
      const w = y > (r.getHighScore?.() ?? 0);
      return i = () => (r.onScoreSubmit ?? r.onGameOver)?.(y, p), o = window.setTimeout(c, S4 * 1e3), w;
    },
    settle: c,
    progress: (y) => r.onScore?.(y),
    muted: () => !l.isEnabled(),
    setMuted: (y) => {
      y === l.isEnabled() && l.toggle();
    }
  }, { game: h, unmount: m } = M4(r.container, f), g = (y) => {
    y.code !== "Escape" || h.input.blocked || !["play", "cinema"].includes(h.ui.screen) || (y.preventDefault(), y.stopImmediatePropagation(), y.repeat || h.input.onKey("back"));
  };
  window.addEventListener("keydown", g, !0);
  const x = window.setInterval(() => h.followMute(!l.isEnabled()), 400);
  return {
    game: h,
    start: () => {
      c(), h.input.blocked = !1, h.load();
    },
    pause: () => {
      h.input.blocked = !0, h.pause();
    },
    resume: () => {
      h.input.blocked = !1, h.resume();
    },
    destroy: () => {
      c(), clearInterval(x), window.removeEventListener("keydown", g, !0), m();
    }
  };
}
export {
  E4 as createTunnel
};
