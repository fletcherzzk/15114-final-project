The idea of this project comes from a difficult project that I will do next semester, which is building hardware specially for solving graph problems. From previous experience of 15113 and 15114, I realized that with the capability of AI, building a auxiliary tool is very easy. Therefore, I decided to build tools and try a basic implementation for my project next semester. 

I started with a lot of planning at first, perhaps more than 1.5 hours. I separated the entire project into parts, and organized the sequence in which I implement these parts. This made sure that I have control over the time, effort, and enables me to at least have a working MVP, which indeed helped me later.

I use Codex app and Codex IDE. Codex app is for discussing ideas, implementations, review, explaining concepts for me, because I think the UI is better and allows branches to help me organized the chats. Codex IDE is, of course, for changing the code directly, as it has direct access to my repo.

I did use agent process, as for each part, I spawn a new agent. The reason is that the parts are highly independent in terms of logic and I don't want previous finished parts to be changed when I am implementing the current part.

I think this final project is really special compared with previous ones I have done in 15113/15114, because I have a really strict requirement on what I want to achieve --- the implemented tool should help me with the future project as much as possible. Therefore, I really have strict specifications on the implementation style and features that the tools support. As a result, the special approach for this project is constraining the agent's behavior -- I want the agent behaves the way exactly I want, and agent does not have many free options. In this project, I spent considerable amount of time writing AGENTS.md, which agents are required to read and follow. This was really helpful, as the AI indeed generates the code exactly the way I want for the solvers.

Interestingly, I noticed that AI behaves really differently if I spend lots of time writing a spec/Agents.md for constraining the agents versus spending relatively less time on spec. For the part in which I asked AI to write the algorithm visualizer, I did not spend a lot of time of spec and constraining agents behaviour, because this was not the core solver for my project. As a result, the AI actually fuse the algorithm visualizer and graph visualizr, which is merging the logics that should be independent parts. This makes me realized the importance of constaining agent's behavior.

After the project, I feel that I am more well-equipped to create project because I am more capable of controling an agent, letting it behave the way I want.

If I can do this one more time, I would probably spend more time on the specs and Agents.md if given more time. Also, I cancelled three add-on feature, which I hope to implement with AI in the future.

Thanks again to all course staff. 



