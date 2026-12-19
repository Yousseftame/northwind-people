import type { RequestHandler } from "express";
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  listEmployeesQuerySchema,
  idParamsSchema,
} from "@ems/contracts";
import { validate } from "../../middleware/validate.js";
import * as service from "./employee.service.js";

export const list: RequestHandler = async (req, res) => {
  const query = validate(listEmployeesQuerySchema, req.query);
  res.json(await service.list(query));
};
export const stats: RequestHandler = async (_req, res) => {
  res.json({ data: await service.stats() });
};
export const get: RequestHandler = async (req, res) => {
  const { id } = validate(idParamsSchema, req.params);
  res.json({ data: await service.get(id) });
};
export const create: RequestHandler = async (req, res) => {
  const data = await service.create(validate(createEmployeeSchema, req.body));
  res
    .location("/api/v1/employees/" + data.id)
    .status(201)
    .json({ data });
};
export const update: RequestHandler = async (req, res) => {
  const { id } = validate(idParamsSchema, req.params);
  const input = validate(updateEmployeeSchema, req.body);
  res.json({ data: await service.update(id, input) });
};
export const remove: RequestHandler = async (req, res) => {
  const { id } = validate(idParamsSchema, req.params);
  await service.remove(id);
  res.status(204).end();
};
