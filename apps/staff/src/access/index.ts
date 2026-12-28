"use client";

import { createAccess } from "@agri/access";
import { STAFF_ACTIONS } from "./actions";

export type StaffAction = keyof typeof STAFF_ACTIONS;

export const { AccessProvider, useAccess, Can, RequireAccess, ActionButton, ActionLink, useActionMutation } =
  createAccess(STAFF_ACTIONS);
