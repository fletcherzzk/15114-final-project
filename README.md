# Deployed link: https://fletcherzzk.github.io/15114-final-project/

## SEE development_trace.md (It records my develepment process at a high level)


## What the project does:
The project implements a backend solver program for 3-colorable(3COL) graph problem with style friendly to transferring hardware, such as using call stack instead of recursive call. 
The also project implements a frontend algorithm visualization tool for the computation trace of the solver, and a frontend interactive visualization tool for displaying the graph corresponding to the adjacency matrix representation and tenary matrix representation.

Note: background information: https://en.wikipedia.org/wiki/3-coloring

## How to use it

Deployed link: https://fletcherzzk.github.io/15114-final-project
Two example graphs are provided while the user can input graph by adding edges.
The user can also input an array indicating the initial coloring for vertices

## Features you are most proud of
1. The visualizer is interactive and connected, meaning that when the user change any of the graph, adjacency matrix, or tenary matrix, the rest will also automatically change to synchoronize to it.
2. I designed the entire algorithm idea by myself, and I noticed that the information in the call stack can be used for drawing traces, which enables the implementation of the algorithm
3. I set the constraints very well, by adding some parallel element in the algorithm while implemented with sequential code

## how to run it locally
### Although it can be run locally, for this project I wish that the TA/grader do not run it locally because I do not want to leak the source algorithm code (but I made it public on github to help grading), which I might need for a future program.

1. Start the backend (requires compiled backend/build/solver.exe):
   .\backend\.venv\Scripts\python.exe backend/app.py
2. Serve the original frontend:
.\backend\.venv\Scripts\python.exe -m http.server 5174 --bind 127.0.0.1 --directory "algorithm visualizer"
Open http://127.0.0.1:5174.
- Local Mode: runs in your browser.


## How secrets are handled:
Since I do not want to leak the source code for the algorithms, I put the algorithm on the backend so that the frontend user cannot see it.

## AI use
Model: Chatgpt 6.1 Sol
I designed the algorithm by myself, and I wrote the comments for the test cases and algorithm by myself, so that all test logics are checked.

AI was responsible for discussing algorithm ideas with me, discussing implementation tool, generating code, and writing test cases.


## Citation
Sklyarov V, Skliarova I, Pimentel B (2006) Modeling and FPGA-based im
plementation of graph coloring algorithms. In: Proc. 3rd International Confer
ence on Autonomous Robots and Agents-ICARA’2006, Palmerston North, New
Zealand, pp 443–448

Iouliia Skliarova, Valery Sklyarov (2006) Software/Configware Implementation of Combinatorial Algorithms. University of Aveiro, Department of Electronics, Telecommunications and Informatics, IEETA, 3810-193 Aveiro, Portugal 