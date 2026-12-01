## Brainstorming & graph visualizer

1 我接下来写15114的final project，我的希望是给FPGA项目写个software implementation

2 Development plan:
1 Spec and skills(if necessary)
2 Program Visualization colored adjacency matrix and "orthogonal matrix" (frontend only)
3 Implement 3 colorability solver (sequential version)
4 Implement parallel library 
5 Implement multiple worker parallel version of 3-colorability solver (parallel version)
6 make the two implementations the backend
7 build performance analysis tool (frontend & backend)
8 build algorithm visualization tool (if time allows)

3 先定programming language： solver + library用c++，其他的frontend用JavaScript + HTML，backend用python，这是一个混合架构

4 backend有能力跑c++吗？

5 1 Readability: 
  Readability is crucial for this project as I wish this the code can be implemented by hardware components on FPGA, so do not use any library, and do not use any concept beyond the scope of the content of cmu 15112, 15122, 15150 and 15210 courses
 

2 Code hierchery is really important 
  The program for 3 colorability should be pure logic and should NOT involve any front end and backend features.
  This program should be testable by itself, this part should be as clean as possible.

3 testing is a really important part:
 The program for 3 colorability should have CI tests


4 programming language:  
   C++ for library and solvers (Important: all C++ files should be able to independently run locally)
   Python for the rest of backend code (gunicorn + flask)
   javascript and HTML for frontend 

这是我目前的一些想法，你觉得有必要写skill吗？




6 我接下来计划写agents.md，这是我目前想好的内容，我们来一起修改
1 Readability: 
  Readability is crucial for this project as I wish this the code can be implemented by hardware components on FPGA, so do not use any library, and do not use any concept beyond the scope of the content of cmu 15112, 15122, 15150 and 15210 courses
 

2 Code hierchery is really important 
  The program for 3 colorability should be pure logic and should NOT involve any front end and backend features.
  This program should be testable by itself, this part should be as clean as possible.

3 testing is a really important part:
 The program for 3 colorability should have CI tests



7 **# AGENTS.md**

**## Scope**
IMPORTANT: All the content for this file only applies to 3 colorability solver program and the parallel library.

**## Project Context**

This project is a software implementation for solving 3 colorability problem, the software program will be  
a reference for a future FPGA-based 3-colorability solver.

The primary goal is to develop understandable, testable, and hardware-oriented algorithms,
rather than simply building a working web application.



**## Readability and Implementation Constraints**

\- Readability is crucial for this project because the core algorithms are intended to be implemented using hardware components on an FPGA in the future. So use programming concepts, data structures, and algorithmic techniques within the scope of CMU 15-112, 15-122, 15-150, and 15-210 so that I will be able to translate the software code into hardware
\- If a concept outside the scope of these courses is necessary, explain the concept and obtain the developer's approval before   introducing it.
\- Use simple and explicit control flow.
\- Try not to use third-party libraries, if you have to use any library, ask for permission.
\- a parallel library is given to you in this github repo.
\- Prioritize simple, explicit, and understandable code over sophisticated abstractions (except using the parallel library for abstraction, which is totally allowed).
\- Use meaningful variable and function names.
\- Explain non-trivial algorithmic decisions in comments.
\- Do not replace existing human-designed algorithms
  with alternative algorithms without approval.


**### Code Hierarchy and Modularity**
\- The core 3-colorability solvers must contain pure computational logic and must not depend on any frontend or backend functionality.
\- Both the sequential and parallel solvers should be independently compilable, executable, and testable locally without running the web application. The solvers must not depend on frontend or backend components.
\- Frontend and backend components should interact with the solvers through clearly defined interfaces without modifying the internal computational logic of the 3 colorability solver
\- All C++ computational modules must be compilable and testable locally without running the web application.
\- Each module must have a clearly defined responsibility.
\- Make each module/function in the colorability solver separately testable if possible


**### Programming Languages**
\- C++ for all solvers and the parallel computing library.


**### Testing and Continuous Integration**
-Test individual modules independently before integrating them into the larger system.
\- Configure GitHub Actions to automatically run the core test suite on every push.
\- Do not modify or weaken existing tests merely to make an incorrect implementation pass.
\- Report failed tests and unresolved correctness issues explicitly.

看看




8 Program Visualization colored adjacency matrix and "orthogonal matrix" (frontend only)
我要写个spec，我要尝试这两个representation



9 Representation A
1 传统的adjacency matrix就是你的理解没有问题，就是2D array，然后有edge是1，没edge是0
2 对于这个case， case就是一个长度为|V|的array，数字对应color（由于是3 colorable，所以是1-3，没有determine是0）
Representation B
1 我希望是lower triangular的
2 我还没想好有什么表示don't care 我们可以讨论一下
3 我目前的想法是三个subsets 分别是三个array，每个存一个index? 我们也可以讨论一下



10 我选option B，这个主意很好；2表示don't care完全没有问题
同时我也补充一下，我希望这个website的核心是input一个matrix（用户可以选择input），展示一个graph，然后就是用那种经典教科书的方法画graph，circle是vertex，line是edge（你懂的，我表述不一定准）
 

11 
1. 请支持8/16/32个vertex的版本
2. 我支持，修改一个representation 另外一个跟着变
3. 最后是我希望color可以点击vertex改变颜色，也可以直接通过修改color的data structure改变颜色


12 非常好非常好，抱歉我又想了一下，
1 让用户自己设置vertex数量吧，最多32个
2 但是不允许mutli-edge


13 我想补充一下，允许export 两种representation，这个加进去。然后再加一个提醒，就是之前被我放在computation logic里面的agents.md在这里不生效
允许用户选择json,c++, python

14
提出几个改动方向：
1 representation A改color直接改数字就可以
2 目前是right/left click都能换颜色，我希望在图里control + left click能够加edge
3 我希望两个representation matrix能直接以list的形式展现，可以通过keyboard change value来改变graph
（AI 已经implement过一版了，所以不用改spec，直接给agent新的prompt，然后让agent改一下spec（同时implement）


## algorithm design