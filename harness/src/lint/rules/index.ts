import { createRegistry } from "../registry";
import { BODY_001, BODY_002, BODY_003, BODY_004 } from "./body";
import { COLL_001, COLL_002 } from "./coll";
import { EVAL_001, EVAL_002, EVAL_003, EVAL_004, EVAL_005 } from "./eval";
import { REL_001 } from "./rel";
import { GLOS_001, GLOS_002 } from "./glos";
import { FM_001, FM_002, FM_003, FM_004, FM_005, FM_006, FM_007, FM_008, FM_009, FM_010 } from "./fm";
import { LANG_001, LANG_002, LANG_003, LANG_004, LANG_005, LANG_006, LANG_007 } from "./lang";
import { LAY_001, LAY_002 } from "./lay";
import { PRIV_001, PRIV_002 } from "./priv";
import { RUN_001, RUN_002 } from "./run";
import { REQ_001, REQ_002, REQ_003 } from "./req";
import { SHARE_001, SHARE_002, SHARE_003 } from "./share";
import { STD_001, STD_002, useRegistry } from "./std";
import { SIZE_001, SIZE_002, SIZE_003, SIZE_004, SIZE_005, SIZE_006 } from "./size";
import { NAME_001, NAME_002, NAME_003, NAME_004, REG_001, REG_002, REG_003, TAX_001, FM_011 } from "./tax";
import { PORT_001 } from "./port";
import { DL_001, DL_002, DL_003, DL_004, FD_001, FD_002, FD_003, FD_004, FD_005, INT_001, INT_002, INT_003 } from "./layering";
import { META_001, META_002, META_003, META_005, META_006 } from "./meta";

/** Every rule of the Skill Standard. Add new rules here. */
export const RULES = createRegistry([
  FM_001, FM_002, FM_003, FM_004, FM_005, FM_006, FM_007, FM_008, FM_009, FM_010, FM_011,
  META_001, META_002, META_003, META_005, META_006,
  LAY_001, LAY_002,
  BODY_001, BODY_002, BODY_003, BODY_004,
  GLOS_001, GLOS_002,
  LANG_001, LANG_002, LANG_003, LANG_004, LANG_005, LANG_006, LANG_007,
  SIZE_001, SIZE_002, SIZE_003, SIZE_004, SIZE_005, SIZE_006,
  SHARE_001, SHARE_002, SHARE_003,
  REQ_001, REQ_002, REQ_003,
  RUN_001, RUN_002,
  REG_001, REG_002, REG_003,
  FD_001, FD_002, FD_003, FD_004, FD_005,
  INT_001, INT_002, INT_003,
  DL_001, DL_002, DL_003, DL_004,
  TAX_001,
  NAME_001, NAME_002, NAME_003, NAME_004,
  STD_001, STD_002,
  PRIV_001, PRIV_002,
  EVAL_001, EVAL_002, EVAL_003, EVAL_004, EVAL_005,
  COLL_001, COLL_002,
  REL_001,
  PORT_001,
]);

useRegistry(RULES);
