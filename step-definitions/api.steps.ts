import { When, Then, DataTable } from '@cucumber/cucumber';
import { expect, request, APIResponse } from '@playwright/test';
import { CustomWorld } from '../support/world';

const BASE = 'https://jsonplaceholder.typicode.com';

// Retries once, and only when the network call itself fails or times out.
// A wrong status code or wrong data is never retried.
async function send(
  method: 'get' | 'post',
  path: string,
  data?: Record<string, string>
): Promise<{ response: APIResponse; body: any }> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const api = await request.newContext({ baseURL: BASE });
    try {
      const response =
        method === 'get'
          ? await api.get(path, { timeout: 15000 })
          : await api.post(path, { data, timeout: 15000 });
      const body = await response.json().catch(() => null);
      await api.dispose();
      return { response, body };
    } catch (error) {
      lastError = error;
      console.log(`API ${method.toUpperCase()} ${path}: network attempt ${attempt} failed`);
      await api.dispose();
    }
  }
  throw lastError;
}

When('I send a GET request to {string}', async function (this: CustomWorld, path: string) {
  const { response, body } = await send('get', path);
  this.apiResponse = response;
  this.apiBody = body;
});

When('I send a POST request to {string} with the body',
  async function (this: CustomWorld, path: string, table: DataTable) {
    const { response, body } = await send('post', path, table.rowsHash());
    this.apiResponse = response;
    this.apiBody = body;
  });

Then('the response status should be {int}',
  async function (this: CustomWorld, status: number) {
    expect(this.apiResponse!.status()).toBe(status);
  });

Then('the response should have the fields {string}',
  async function (this: CustomWorld, fields: string) {
    for (const field of fields.split(',').map((f) => f.trim())) {
      expect(this.apiBody).toHaveProperty(field);
    }
  });

Then('the response should contain {int} items',
  async function (this: CustomWorld, count: number) {
    expect(Array.isArray(this.apiBody)).toBe(true);
    expect(this.apiBody).toHaveLength(count);
  });

Then('the response field {string} should be {string}',
  async function (this: CustomWorld, field: string, value: string) {
    expect(this.apiBody[field]).toBe(value);
  });