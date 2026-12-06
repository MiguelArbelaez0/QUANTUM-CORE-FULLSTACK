import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import App from "./App";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function mockApi(initial = []) {
  let rows = initial.map(r => ({ ...r }));
  vi.stubGlobal("fetch", vi.fn(async (url, options = {}) => {
    const id = Number(url.split("/").at(-1));
    const data = options.body ? JSON.parse(options.body) : null;
    if (options.method === "POST") rows.push({ ...data, id: 1 });
    if (options.method === "PUT") rows = rows.map(r => r.id === id ? { ...data, id } : r);
    if (options.method === "DELETE") rows = rows.filter(r => r.id !== id);
    return { ok: true, json: async () => options.method ? {} : structuredClone(rows) };
  }));
}
it("creates, edits, cancels deletion, deletes and refreshes statistics", async () => {
  mockApi();
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByText("No hay transacciones")).toBeInTheDocument();
  await user.type(screen.getByLabelText("Código"), "T1");
  await user.type(screen.getByLabelText("Monto"), "100");
  await user.type(screen.getByLabelText("Impacto"), "0.25");
  await user.click(screen.getByRole("button", { name: "Crear transacción" }));
  expect(await screen.findByText("T1")).toBeInTheDocument();
  expect(screen.getByText("Total créditos").parentElement).toHaveTextContent("100");
  await user.click(screen.getByRole("button", { name: "Editar" }));
  const edit = screen.getByRole("dialog");
  await user.clear(within(edit).getByLabelText("Monto"));
  await user.type(within(edit).getByLabelText("Monto"), "40");
  await user.selectOptions(within(edit).getByLabelText("Tipo de transacción"), "DEBITO");
  await user.click(within(edit).getByRole("button", { name: "Confirmar edición" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByText("Total débitos").parentElement).toHaveTextContent("40");
  expect(screen.getByText("Saldo neto").parentElement).toHaveTextContent(/-.*40/);
  await user.click(screen.getByRole("button", { name: "Eliminar" }));
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Eliminar" })).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "Eliminar" }));
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sí, eliminar" }));
  expect(await screen.findByText("No hay transacciones")).toBeInTheDocument();
  expect(screen.getByText("Saldo neto").parentElement).toHaveTextContent("0");
});
it("shows load failure and retries", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
  mockApi();
  await userEvent.click(screen.getByRole("button", { name: "Actualizar" }));
  expect(await screen.findByText("No hay transacciones")).toBeInTheDocument();
});
it("shows loading until server resolves", () => {
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  render(<App />);
  expect(screen.getByText("Cargando transacciones...")).toBeInTheDocument();
});
it("keeps the form and exposes server validation errors", async () => {
  mockApi();
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText("No hay transacciones");
  await user.type(screen.getByLabelText("Código"), "T1");
  await user.type(screen.getByLabelText("Monto"), "0");
  await user.type(screen.getByLabelText("Impacto"), "0");
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({ error: "El código ya existe" }) })));
  await user.click(screen.getByRole("button", { name: "Crear transacción" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("El código ya existe");
  expect(screen.getByLabelText("Código")).toHaveValue("T1");
});
it("keeps deletion errors inside the dialog", async () => {
  mockApi([{ id: 1, codigo: "T1", tipo: "CREDITO", monto: 10, impacto: 0 }]);
  render(<App />);
  await userEvent.click(await screen.findByRole("button", { name: "Eliminar" }));
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({ error: "Base de datos no disponible" }) })));
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sí, eliminar" }));
  expect(await within(screen.getByRole("dialog")).findByRole("alert")).toHaveTextContent("Base de datos no disponible");
});
