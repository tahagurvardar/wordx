import { getServerEnvironment } from "@/server/env";
import { DevelopmentCaptureEmailService, InMemoryTransactionalEmailService, ResendTransactionalEmailService } from "./adapters";
import type { TransactionalEmailService } from "./service";

let service: TransactionalEmailService | undefined;
export function getTransactionalEmailService(): TransactionalEmailService {
  if (!service) {
    const environment = getServerEnvironment();
    service = environment.emailAdapter === "resend" ? new ResendTransactionalEmailService(environment) : new DevelopmentCaptureEmailService(environment);
  }
  return service;
}
export function setTransactionalEmailServiceForTests(next?: TransactionalEmailService) { service = next; }
export function getCapturedEmailsForTests() { return service instanceof InMemoryTransactionalEmailService ? service.messages : []; }
