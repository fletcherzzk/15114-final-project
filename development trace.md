# Development plan:
1 Spec and skills(if necessary)
2 Program Visualization colored adjacency matrix and "ternary orthogonal matrix" (frontend only)
3 Implement 3 colorability solver (sequential version)
3.1 Write test cases
4 Implement parallel library 
5 Implement multiple worker parallel version of 3-colorability solver (parallel version)
6 make the two implementations the backend
7 build performance analysis tool (frontend & backend)
8 build algorithm visualization tool (if time allows)

Note: Step 3.5，4.5，5.5 building the interface for software and hardware if possible



## Step 1:
Writing the Agent.md: making these decisions 
1 programming language:  
   C++ for library and solvers (lower level)
   python for the rest of backend code (had lot of experience using python for backend)
   javascript and HTML for frontend (of course)

2  I choose to write an AGENTS.md instead of a skill, because I want the agents to be more controllable and I do have lots of implementation contraint.
   Note: the difference between agents.md and skill.md as far as I learned.
   The most essential difference is that agent will always look through at agents.md, while the use of skill is optional
   Also, since I want more contraint than providing additional tools/knowledge/instructions, I think an agent.md would be better
   Also, since reusability is not what I strong desire, I think a skill is not that necessary.

I have decided that I should have a spec for each separate part I want.



## Step 2: Program Visualization colored adjacency matrix and "orthogonal matrix" (frontend only)
1 I wrote a spec with the help from AI: I have specified all details taht I want.
2 Handed to AI to finish it
3 Polished and revised it a bit.

## Step 3: Implement 3 colorability solver (sequential version):
1 Write a spec, which is more like an algorithm description:
  This is very in detail and very specified, so it takes a lot of time.

2 Checking the solver solution given by AI and I have added comments

3 working on test cases

## Step 3.5:
Very interestingly:
To visualize the test cases, I change the visualizer website to allow importing matrix and import coloring

Checked test cases:
The test logics are really really intact and good 
But the implementation details are specified by test cases
The test cases are bit too strict

## Note: Step 4 and 5 will be cancelled for 15114 project due to time list
Another reason is that I realized developing a parallel solver might require some help from the visualizer

## Note: Step 6 will be defered to the end

## Note: Step 7 will be defered
I will build a timer if time allows
The reason is that without parallel version, timing and performance analysis are not that important

## Step 8: algorithm visuallizer
I wrote a spec
Interestingly, agent is trying to fuse the two visualizer, which is bad.
Also, I noticed that HTML is not able to run C++, which is very surprising to me.

## Step 6: implementing the backend
I wrote a spec
Running C++ on the backend was easier than I thought
I made sure that when deployed on github, backend source code will not be exposed. (By adding constraints in the deployment folder for github)

