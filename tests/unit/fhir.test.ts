import { describe, expect, it } from "vitest";

describe("server FHIR integrat (Postgres)", () => {
  it("transaction (PUT/DELETE), read, search după pacient, count, metadata", async () => {
    const s = await import("@/lib/fhir/store");
    const tx = await s.storeTransaction([
      { method: "PUT", url: "Patient/p-test", resource: { resourceType: "Patient", id: "p-test", name: [{ family: "Test" }] } },
      { method: "PUT", url: "Condition/c-1", resource: { resourceType: "Condition", id: "c-1", subject: { reference: "Patient/p-test" } } },
      { method: "PUT", url: "Condition/c-2", resource: { resourceType: "Condition", id: "c-2", subject: { reference: "Patient/altul" } } },
    ]);
    expect(tx.type).toBe("transaction-response");
    expect(tx.entry.length).toBe(3);
    expect((await s.storeRead("Patient", "p-test"))!.id).toBe("p-test");
    expect(await s.storeRead("Patient", "nu-exista")).toBeNull();
    const found = await s.storeSearch("Condition", new URLSearchParams({ patient: "p-test" }));
    expect(found.total).toBe(1);
    expect((found.entry[0].resource as { id: string }).id).toBe("c-1");
    expect((await s.storeSearch("Condition", new URLSearchParams({ _summary: "count" }))).total).toBe(2);
    // PUT de 2 ori = upsert; DELETE într-un Bundle
    await s.storePut({ resourceType: "Patient", id: "p-test", active: true });
    expect(((await s.storeRead("Patient", "p-test")) as { active?: boolean }).active).toBe(true);
    await s.storeTransaction([{ method: "DELETE", url: "Condition/c-1" }, { method: "DELETE", url: "Condition/nu-exista" }]);
    expect(await s.storeRead("Condition", "c-1")).toBeNull();
    expect((await s.storeCounts()).Condition).toBe(1);
    expect(s.capabilityStatement().resourceType).toBe("CapabilityStatement");
  });

  it("clientul folosește serverul integrat când FHIR_INTERNAL=1", async () => {
    process.env.FHIR_INTERNAL = "1"; delete process.env.FHIR_BASE_URL;
    const c = await import("@/lib/fhir/client");
    expect(c.fhirInternal()).toBe(true);
    expect(await c.fhirAvailable()).toBe(true);
    await c.fhirPut({ resourceType: "Task", id: "t-x", status: "requested" });
    expect(((await c.fhirRead("Task", "t-x")) as { status: string }).status).toBe("requested");
    await c.fhirTransaction([{ method: "PUT", url: "Task/t-y", resource: { resourceType: "Task", id: "t-y", status: "completed" } }]);
    expect(((await c.fhirRead("Task", "t-y")) as { status: string }).status).toBe("completed");
  });
});
