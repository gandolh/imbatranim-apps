const NEWER_FUNCTIONS = new Set(
  `ACOT ACOTH AGGREGATE ARABIC ARRAYTOTEXT BASE BETA.DIST BETA.INV BINOM.DIST BINOM.DIST.RANGE BINOM.INV BITAND
  BITLSHIFT BITOR BITRSHIFT BITXOR BYCOL BYROW CEILING.MATH CEILING.PRECISE CHISQ.DIST CHISQ.DIST.RT CHISQ.INV
  CHISQ.INV.RT CHISQ.TEST CHOOSECOLS CHOOSEROWS COMBINA CONCAT CONFIDENCE.NORM CONFIDENCE.T COT COTH COVARIANCE.P
  COVARIANCE.S CSC CSCH DAYS DECIMAL DROP ENCODEURL ERF.PRECISE ERFC.PRECISE EXPAND EXPON.DIST F.DIST F.DIST.RT F.INV
  F.INV.RT F.TEST FILTER FLOOR.MATH FLOOR.PRECISE FORECAST.LINEAR FORMULATEXT GAMMA GAMMA.DIST GAMMA.INV
  GAMMALN.PRECISE GAUSS HSTACK HYPGEOM.DIST IFNA IFS IMCOSH IMCOT IMCSC IMCSCH IMSEC IMSECH IMSINH IMTAN ISFORMULA
  ISOWEEKNUM LOGNORM.DIST LOGNORM.INV MAKEARRAY MAP MAXIFS MINIFS MODE.MULT MODE.SNGL MUNIT NEGBINOM.DIST NORM.DIST
  NORM.INV NORM.S.DIST NORM.S.INV NUMBERVALUE PDURATION PERCENTILE.EXC PERCENTILE.INC PERCENTRANK.EXC PERCENTRANK.INC
  PERMUTATIONA PHI POISSON.DIST QUARTILE.EXC QUARTILE.INC RANDARRAY RANK.AVG RANK.EQ REDUCE RRI SCAN SEC SECH SEQUENCE
  SHEET SHEETS SKEW.P SORT SORTBY STDEV.P STDEV.S SWITCH T.DIST T.DIST.2T T.DIST.RT T.INV T.INV.2T T.TEST TAKE
  TEXTAFTER TEXTBEFORE TEXTJOIN TEXTSPLIT TOCOL TOROW UNICHAR UNICODE UNIQUE VALUETOTEXT VAR.P VAR.S VSTACK
  WEIBULL.DIST WRAPCOLS WRAPROWS XLOOKUP XMATCH XOR Z.TEST`.split(/\s+/),
);
const WORKSHEET_ONLY = new Set(["FILTER", "SORT"]);

const HAS_NAMED_PARAMETERS = /_xlpm\./i;

// Quoted text, a quoted sheet name and a table's column are matched whole, so that no name is looked for inside them.
const FUNCTION_NAME =
  /"(?:[^"]|"")*"|'(?:[^']|'')*'|\[(?:'.|[^[\]']|\[(?:'.|[^[\]'])*\])*\]|(?<![\p{L}\p{N}_.\\!])([\p{L}_][\p{L}\p{N}_.\\]*)(?=\()/gu;

function storedName(name: string): string {
  return (WORKSHEET_ONLY.has(name) ? "_xlfn._xlws." : "_xlfn.") + name;
}

function renameFunctions(formula: string, rename: (name: string) => string): string {
  if (HAS_NAMED_PARAMETERS.test(formula)) return formula;
  return formula.replace(FUNCTION_NAME, (match, name?: string) => (name === undefined ? match : rename(name)));
}

export function fromExcelNames(formula: string): string {
  return renameFunctions(formula, (stored) => {
    const name = stored.replace(/^_xlfn\.(_xlws\.)?/, "");
    return NEWER_FUNCTIONS.has(name) && stored === storedName(name) ? name : stored;
  });
}

export function toExcelNames(formula: string): string {
  return renameFunctions(formula, (typed) => {
    const name = typed.toUpperCase();
    return NEWER_FUNCTIONS.has(name) ? storedName(name) : typed;
  });
}
