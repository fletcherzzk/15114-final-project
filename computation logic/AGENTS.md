# AGENTS.md

## Scope
IMPORTANT: All instructions in this file apply exclusively to the 3-colorability solvers and the parallel computing library.

## Project Context

This project is a software implementation for solving 3 colorability problem, the software program will be  
a reference for a future FPGA-based 3-colorability solver.

The primary goal is to develop understandable, testable, and hardware-oriented algorithms,
rather than simply building a working web application.



## Readability and Implementation Constraints

- Readability is crucial for this project because the core algorithms are intended to be implemented using hardware components on an FPGA in the future. So use programming concepts, data structures, and algorithmic techniques within the scope of CMU 15-112, 15-122, 15-150, and 15-210 so that I will be able to translate the software code into hardware
- If a concept outside the scope of these courses is necessary, explain the concept and obtain the developer's approval before   introducing it.
- Use simple and explicit control flow.
- Do not introduce any third-party libraries without explicit approval.
- Standard C++ libraries may be used for essential operations, but must not be used to bypass the intended implementation of core algorithms. 
- When using standard C++ libraries, if the use is non-trivial (i.e. the resulting code is really hard to convert to hardware component), as for permission
- Prioritize simple, explicit, and understandable code over sophisticated abstractions (except using the parallel library for abstraction, which is totally allowed).
- Use meaningful variable and function names.
- Explain non-trivial algorithmic decisions in comments.
- Do not replace or substantially modify human-designed algorithms without explicit approval. 


## Code Hierarchy and Modularity
- The core 3-colorability solvers must contain pure computational logic and must not depend on any frontend or backend functionality.
- Both the sequential and parallel solvers should be independently compilable, executable, and testable locally without running the web application. The solvers must not depend on frontend or backend components.
- Frontend and backend components should interact with the solvers through clearly defined interfaces without modifying the internal computational logic of the 3 colorability solver
- All C++ computational modules must be compilable and testable locally without running the web application.
- Each module must have a clearly defined responsibility.
- Make each module/function in the colorability solver separately testable if possible


## Programming Languages
- C++ for all solvers and the parallel computing library.


## Testing and Continuous Integration
- Develop tests alongside the implementation rather than postponing testing until the end of development. 
- Keep the test suite small. Two representative test cases per logical component are generally sufficient, unless additional tests are necessary to cover important edge cases.
- Make sure the test cases are also readable.
- Test individual modules independently before integrating them into the larger system.
- Configure GitHub Actions to automatically run the core test suite on every push.
- Do not modify or weaken existing tests merely to make an incorrect implementation pass.
- Report failed tests and unresolved correctness issues explicitly.