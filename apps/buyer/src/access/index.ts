"use client";

import { createAccess } from "@agri/access";
import { BUYER_ACTIONS } from "./actions";

export const { AccessProvider, useAccess, Can, RequireAccess, ActionButton, ActionLink, useActionMutation } =
  createAccess(BUYER_ACTIONS);
