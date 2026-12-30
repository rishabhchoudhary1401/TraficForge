# Runner Architecture (ARCHIVED)

> **This document is archived.** TrafficForge has pivoted from load testing to edge testing. The heavy client-side Runner described here is no longer part of the V1 plan.
>
> Edge testing uses a lightweight, sequential HTTP executor instead of a distributed load generator. See [V1_PLAN.md](V1_PLAN.md) for the current architecture.

---

<details>
<summary>Original runner architecture (for reference only)</summary>

## Summary

TrafficForge originally planned a **server control plane** and a **client-side data plane**. The server would host the web UI, scan repositories, use AI to propose API catalogs and load scenarios, and store run results. An installed TrafficForge Runner on the client's machine would execute approved scenarios using TrafficForge's own load engine.

The runner was a local CLI/service that would send traffic from the client machine to reach `localhost` and client networks. The browser UI would control runs and display progress but not generate load.

## Why This Was Archived

- **Spam/abuse risk**: Sending thousands of requests to arbitrary targets raised ownership and authorization concerns.
- **Complexity**: Worker threads, distributed execution, concurrency management, and client-side installation added significant V1 scope.
- **Edge testing doesn't need it**: Testing boundary/adversarial inputs requires sequential, targeted requests — not mass traffic.

The edge test executor is simpler, safer, and covers the core value proposition (finding bugs through intelligent input testing).

</details>
