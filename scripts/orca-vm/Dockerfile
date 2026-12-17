FROM node:26-bookworm

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    git \
    jq \
    openssh-server \
    ripgrep \
    sudo \
    && rm -rf /var/lib/apt/lists/*

# Install GitHub CLI (gh)
RUN mkdir -p -m 755 /etc/apt/keyrings \
    && curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg -o /etc/apt/keyrings/githubcli-archive-keyring.gpg \
    && chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg \
    && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" > /etc/apt/sources.list.d/github-cli.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends gh \
    && rm -rf /var/lib/apt/lists/*

# Install OpenAI Codex CLI
RUN npm install -g @openai/codex \
    && npm cache clean --force

# Create non-root user for SSH workspace sessions
RUN useradd -m -s /bin/bash orca \
    && echo "orca ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/orca \
    && chmod 0440 /etc/sudoers.d/orca \
    && mkdir -p /home/orca/workspace /run/sshd \
    && chown -R orca:orca /home/orca

# Configure sshd cleanly; host keys are generated per-container on first boot
RUN rm -f /etc/ssh/ssh_host_* \
    && sed -i 's/^#\?PubkeyAuthentication.*/PubkeyAuthentication yes/' /etc/ssh/sshd_config \
    && sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config \
    && sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config \
    && sed -i 's/^#\?PermitUserEnvironment.*/PermitUserEnvironment yes/' /etc/ssh/sshd_config \
    && grep -q '^PermitUserEnvironment yes' /etc/ssh/sshd_config || echo 'PermitUserEnvironment yes' >> /etc/ssh/sshd_config

# Configure git to use gh credential helper system-wide
RUN git config --system credential.https://github.com.helper '!gh auth git-credential'

COPY orca-docker-ssh-entrypoint /usr/local/bin/orca-docker-ssh-entrypoint
RUN sed -i 's/\r$//' /usr/local/bin/orca-docker-ssh-entrypoint \
    && chmod 0755 /usr/local/bin/orca-docker-ssh-entrypoint

EXPOSE 22
ENTRYPOINT ["/usr/local/bin/orca-docker-ssh-entrypoint"]
