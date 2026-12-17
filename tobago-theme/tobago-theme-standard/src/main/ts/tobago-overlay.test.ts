/*
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */

import {Overlay} from "./tobago-overlay";
import {OverlayType} from "./tobago-overlay-type";
import {AjaxQueueStatic} from "./tobago-ajax-queue-static";
import {QueueItem} from "./tobago-ajax-queue";

beforeAll(() => {
  Object.defineProperty(globalThis, "faces", {
    configurable: true,
    value: {
      ajax: {
        request: jest.fn(),
        response: jest.fn(),
        addOnError: jest.fn(),
        addOnEvent: jest.fn()
      }
    }
  });

  globalThis.ResizeObserver ??= class {
    observe(): void {
    }

    unobserve(): void {
    }

    disconnect(): void {
    }
  };

  document.dispatchEvent(new Event("tobago.init"));
  document.body.innerHTML = `<tobago-page><form><div class="tobago-page-menuStore"></div></form></tobago-page>`;
});

afterEach(() => {
  document.body.replaceChildren();
});

test("Ignore invalid IDs", () => {
  Overlay.render("invalidId", OverlayType.ajax);
  Overlay.remove("invalidId");

  expect(true).toBeTruthy();
});

interface Request {
  source: Element;
  options: faces.ajax.RequestOptions;
}

function enqueue(queue: QueueItem[], sourceId: string, render: string): Request {
  const source = document.getElementById(sourceId);
  const options: faces.ajax.RequestOptions = {
    render: render,
    onevent: (data: faces.AjaxEvent) => AjaxQueueStatic.ajaxEventListener(queue, data.source, data.type, data.status)
  };
  AjaxQueueStatic.request(queue, source, null, options, jest.fn());
  return {source, options};
}

function fire(request: Request, status: faces.AjaxEventStatus): void {
  request.options.onevent({type: "event", status: status, source: request.source} as faces.AjaxEvent);
}

function overlayOf(id: string): Element {
  return document.getElementById(id).querySelector(":scope > tobago-overlay");
}

function initPanels(): void {
  document.body.innerHTML = `
<tobago-page wait-overlay-delay-ajax="3000"><form>
  <div class="tobago-page-menuStore"></div>
  <div id="panel1"><span id="reload1"></span></div>
  <div id="panel2"><span id="reload2"></span></div>
</form></tobago-page>`;
}

test("Overlay of a finished request is not rendered again by the next queued request", () => {
  initPanels();
  const queue: QueueItem[] = [];

  const request1 = enqueue(queue, "reload1", "reload1 panel1");
  fire(request1, "begin");
  expect(overlayOf("panel1")).not.toBeNull();

  const request2 = enqueue(queue, "reload2", "reload2 panel2");
  expect(queue.length).toBe(2);

  fire(request1, "complete");
  document.getElementById("panel1").innerHTML = `<span id="reload1"></span>`; // simulate DOM update
  fire(request1, "success");
  expect(queue.length).toBe(1);
  expect(overlayOf("panel1")).toBeNull();

  fire(request2, "begin");
  expect(overlayOf("panel1")).toBeNull();
  expect(overlayOf("panel2")).not.toBeNull();

  fire(request2, "complete");
  fire(request2, "success");
  expect(queue.length).toBe(0);
  expect(document.querySelectorAll("tobago-overlay").length).toBe(0);
});

test("Complete event does not throw if overlay is missing", () => {
  initPanels();
  const queue: QueueItem[] = [];

  const request = enqueue(queue, "reload1", "reload1 panel1");
  fire(request, "begin");
  document.getElementById("panel1").innerHTML = `<span id="reload1"></span>`; // simulate DOM update

  expect(() => fire(request, "complete")).not.toThrow();
  fire(request, "success");
  expect(queue.length).toBe(0);
});
