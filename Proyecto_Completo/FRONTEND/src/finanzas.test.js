import { describe, expect, it } from "vitest";
import { datosDe, estadisticasDe, formatearMoneda } from "./finanzas";

describe("financial contract", () => {
  it("calculates credits, debits, transfers and net exactly", () => {
    expect(estadisticasDe([
      { tipo: "CREDITO", monto: 100 }, { tipo: "DEBITO", monto: 30 },
      { tipo: "TRANSFERENCIA", monto: 999 },
    ])).toEqual({ total: 3, creditos: 100n, debitos: 30n, saldoNeto: 70n });
    expect(estadisticasDe([]).saldoNeto).toBe(0n);
    expect(estadisticasDe([{ tipo: "DEBITO", monto: 30 }]).saldoNeto).toBe(-30n);
  });
  it("formats totals above Number precision without losing pesos", () => {
    expect(formatearMoneda(9007199254740993n)).toContain("9.007.199.254.740.993");
  });
  it.each([null, -1, 0.1, "10", NaN, Infinity, 2147483648])("rejects invalid server money %s", (monto) => {
    expect(() => estadisticasDe([{ tipo: "CREDITO", monto }])).toThrow();
  });
  it.each(["", "-1", "0.5", "2147483648"])("rejects invalid form amount %s", (monto) => {
    expect(() => datosDe({ codigo: "T1", tipo: "CREDITO", monto, impacto: "0" })).toThrow();
  });
  it("accepts zero, trims code, preserves fractional impact", () => {
    expect(datosDe({ codigo: " T1 ", tipo: "CREDITO", monto: "0", impacto: "-0.25" }))
      .toEqual({ codigo: "T1", tipo: "CREDITO", monto: 0, impacto: -0.25 });
  });
});
