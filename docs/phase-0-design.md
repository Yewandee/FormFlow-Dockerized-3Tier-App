# FormFlow - Phase 0 Design Worksheet

**Project:** Dockerized 3-Tier Application with Full CI/CD  
**Submission type:** Individual Cloud and DevOps Capstone  
**Application stack:** React, Nginx, Node.js, Express, and PostgreSQL  
**Delivery stack:** Docker, Docker Compose, Docker Hub, GitHub Actions, and one Ubuntu Linux VM  
**Status:** Approved design for implementation

## 1. Client problem and design response

FormFlow is a small SaaS application preparing for an investor demonstration. The team needs to release changes frequently while always knowing the exact version running in production. A failed release must be reversible quickly, but the client does not want to pay for a second staging environment.

The previous deployment method copied files to a server manually over SSH. That process was not reproducible, did not identify the deployed version reliably, and offered no dependable rollback path.

FormFlow will replace that process with:

- Three separate containers for the frontend, backend, and database.
- Docker Compose for repeatable service configuration and deployment.
- Immutable frontend and backend image tags based on the Git commit SHA.
- Docker Hub as the image registry.
- GitHub Actions for testing, building, publishing, and deployment.
- Health checks that must pass before a release is considered successful.
- A recorded previous known-good image tag for fast rollback.
- One Linux VM to meet the client's current cost constraint.

## 2.1 Tier boundaries

### Frontend tier - React and Nginx

The frontend container will:

- Build the React source into static production assets.
- Serve those assets through Nginx on container port 80.
- Be the only tier published to the VM's public port 80.
- Forward browser requests beginning with `/api` to the backend service.
- Display the request form, validation feedback, and recent submissions.

The frontend will not contain PostgreSQL credentials and will not connect to the database. Separating it from the backend produces a small runtime image, keeps server logic out of the browser-facing tier, and allows the user interface to be rebuilt independently.

### Backend tier - Node.js and Express

The backend container will:

- Listen on container port 3000.
- Expose the FormFlow REST API.
- Validate and normalize form input.
- Use parameterized SQL queries for database operations.
- Provide liveness and readiness endpoints.
- Connect to PostgreSQL using environment-based configuration.

Port 3000 will not be published on the production VM. Nginx will reach the backend by its Compose service name, `backend`, through `frontend_network`. Separating this tier protects application logic and ensures that the browser never receives direct database access.

### Database tier - PostgreSQL

The database container will:

- Run PostgreSQL on container port 5432.
- Store validated form submissions.
- Persist its data in the named volume `postgres_data`.
- Accept connections from the backend through `backend_network`.
- Remain unreachable directly from the public internet.

The database is separate so frontend or backend image replacement does not remove application data. The named volume survives ordinary container recreation and `docker compose down` operations.

### Network boundaries

Two Compose networks will enforce the intended communication paths:

| Network | Members | Purpose |
| --- | --- | --- |
| `frontend_network` | Frontend and backend | Allows Nginx to send `/api` requests to Express |
| `backend_network` | Backend and database | Allows Express to communicate with PostgreSQL |

`backend_network` is configured as an internal network. The frontend is not attached to it and therefore has no direct route to PostgreSQL.

The production request path is:

```text
Browser -> Frontend/Nginx:80 -> Backend/Express:3000 -> PostgreSQL:5432
```

### Local-development exception

During application development, `npm run dev` deliberately uses an in-memory submission store. This allows the React and Express behavior to be learned and tested before container work begins. Memory data is temporary and resets when the backend restarts.

This is not the production architecture. Docker Compose explicitly sets `DATA_STORE=postgres`, so every containerized and deployed release uses PostgreSQL as the persistent third tier.

## 2.2 Versioning, tagging, deployment, and rollback

### Image-tagging strategy

The frontend and backend images will use immutable tags containing the full Git commit SHA:

```text
<dockerhub-user>/formflow-frontend:sha-<full-git-commit-sha>
<dockerhub-user>/formflow-backend:sha-<full-git-commit-sha>
```

Both images in a release will receive the same SHA tag, which connects the running containers to one exact source-code revision. Production deployment will not depend on the mutable `latest` tag.

The pipeline will also record the immutable image digests returned by Docker Hub. The Git SHA identifies the source revision; the digest identifies the exact image content.

### Identifying the live production version

The production Compose configuration will reference an `IMAGE_TAG` variable stored in the VM's restricted, untracked deployment `.env` file:

```text
IMAGE_TAG=sha-<full-git-commit-sha>
```

After a successful deployment, the following will be recorded in a deployment history log:

- Deployment timestamp.
- Git commit SHA and `IMAGE_TAG`.
- Frontend and backend image references.
- Frontend and backend image digests.
- Health-check result.
- Previous known-good tag.

The live version can be confirmed from the deployment record and checked against the running containers using `docker compose images` and `docker inspect`.

### CI/CD release sequence

1. A reviewed change is pushed to the protected GitHub branch.
2. GitHub Actions checks out the exact commit.
3. Backend tests and the frontend lint/build checks run.
4. The workflow builds both Docker images.
5. Both images are tagged with `sha-${GITHUB_SHA}`.
6. The workflow authenticates to Docker Hub using a GitHub Actions secret.
7. Both versioned images are pushed to Docker Hub.
8. The workflow connects to the Linux VM using an SSH deployment key.
9. The current production tag is preserved as the previous known-good tag.
10. The new `IMAGE_TAG` is written to the VM's deployment configuration.
11. Docker Compose pulls and recreates the frontend and backend services.
12. The pipeline checks the public application and `/api/health/ready` endpoint.
13. Only a passing deployment is recorded as the new known-good release.

### Rollback procedure

If deployment validation fails, or a serious problem is discovered after release:

1. Record the failed tag, symptom, logs, and health-check result.
2. Retrieve the previous known-good `IMAGE_TAG` from the deployment record.
3. Restore that tag in the VM's deployment `.env` file.
4. Pull the known-good images.
5. Recreate the application services from those immutable images.
6. Verify container state and the public readiness endpoint.
7. Test a real form submission and confirm that existing PostgreSQL data remains available.
8. Record the rollback timestamp and evidence.

The core VM commands will be:

```bash
# Set IMAGE_TAG in the untracked deployment .env to the known-good SHA tag.
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml ps
curl --fail http://localhost/api/health/ready
```

The PostgreSQL volume is not deleted during rollback. Database schema changes must remain backward-compatible with at least the previous application release. A controlled failed deployment and a successful rollback will be performed once and captured as evidence.

## 2.3 Secrets-handling plan

| Value | Why it is needed | Storage and delivery method |
| --- | --- | --- |
| PostgreSQL password | Authenticates the backend and PostgreSQL initialization | Local untracked `.env` during testing; restricted untracked `.env` on the VM; injected by Docker Compose |
| PostgreSQL user and database name | Selects the application role and database | `.env`/Compose configuration; treated as configuration rather than confidential credentials |
| Docker Hub access token | Allows CI to push versioned images | GitHub Actions Secret named `DOCKERHUB_TOKEN` |
| Docker Hub username | Names the image repository | GitHub Actions variable named `DOCKERHUB_USERNAME` |
| VM SSH private key | Authenticates automated deployment | GitHub Actions Secret named `VM_SSH_KEY` |
| VM host and SSH username | Identifies the deployment destination | GitHub Actions Secrets or protected repository variables |

The following rules apply:

- Real secrets will never be committed to Git.
- `.env`, private keys, and local secret files are excluded by `.gitignore`.
- `.env.example` contains names and safe placeholders only.
- Dockerfiles contain no credentials or tokens.
- GitHub Actions will access secrets only through the `secrets` context.
- Workflow logs and deployment scripts will not print secret values.
- The production `.env` will be readable only by the deployment user.
- Docker Hub will use a scoped access token rather than an account password.
- Secrets will be rotated if exposed or when access is no longer required.

The current implementation uses Compose environment injection from a protected `.env` file. Docker Swarm secrets are not claimed because this project uses ordinary Docker Compose on one VM.

## 3. Health and deployment validation

The system has dependency-aware checks:

- PostgreSQL uses `pg_isready`.
- Backend liveness checks that the Express process responds.
- Backend readiness executes `SELECT 1` against PostgreSQL when `DATA_STORE=postgres`.
- Frontend health checks that Nginx serves its local `/health` endpoint.
- Public deployment validation calls `/api/health/ready` through Nginx, testing the frontend-to-backend route and the backend-to-database dependency.

Compose starts the backend only after PostgreSQL becomes healthy and starts the frontend only after the backend becomes healthy. A deployment is not considered successful merely because containers are running.

## 4. Infrastructure and cost decision

The application will run on one Ubuntu Linux VM with Docker Engine and Docker Compose. This meets the client's cost constraint and avoids maintaining a second staging environment.

The VM firewall or cloud security group will allow public inbound TCP port 80. SSH access will be restricted to administration and CI/CD deployment. Backend port 3000 and database port 5432 will not be publicly allowed or published.

The single VM is an accepted single point of failure for this capstone demonstration. A production system with stronger availability requirements would use managed database backups, multiple application instances, TLS, monitoring, and a load balancer.

## 5. Risks and trade-offs

| Decision | Benefit | Risk or limitation | Mitigation |
| --- | --- | --- | --- |
| One Linux VM | Low cost and simple operation | Single point of failure | Document limitation and maintain reproducible deployment |
| Frequent automated releases | Faster delivery | A bad change can reach production quickly | Tests, immutable tags, health validation, and rollback |
| Separate containers | Isolation and independent image builds | More networking and configuration | Compose defines and documents all relationships |
| Named PostgreSQL volume | Data survives container replacement | A volume is not a complete backup | Add backup and restore procedures for real production use |
| No staging environment | Lower infrastructure cost | Less pre-production validation | Local Compose testing and strict CI checks |
| Port 80 HTTP | Meets the capstone access requirement | Traffic is not encrypted | Use HTTPS and automated certificates in real production |

## 6. Evidence and success criteria

The implementation is successful when the repository contains:

- Separate working frontend and backend Dockerfiles.
- A Compose configuration that starts all three tiers.
- A named PostgreSQL volume and isolated networks.
- Versioned frontend and backend images in Docker Hub.
- A GitHub Actions workflow that tests, builds, pushes, and deploys.
- A public deployment reachable through the VM on port 80 without another application port in the URL.
- A deployment record identifying the exact live Git SHA and image digests.
- Screenshots or logs showing a successful deployment.
- A deliberately tested rollback with before-and-after evidence.
- An incident report containing the symptom, investigation trail, root cause, fix, proof, and design reflection.

Functional validation must also prove that:

- The frontend can submit a valid form through Nginx.
- The backend rejects invalid input.
- The backend stores and retrieves submissions from PostgreSQL.
- Data remains after application container recreation.
- The frontend cannot connect directly to the database.
- Health-check failure prevents a release from being marked successful.

## 7. Design conclusion

This design replaces manual file copying with a traceable and repeatable release process. Separate tier boundaries protect database access, immutable Git-SHA image tags identify every release, health checks provide deployment evidence, and the known-good tag enables reliable rollback. The approach meets the investor-demo deadline and cost constraint while remaining explainable, testable, and reproducible from a clean repository clone.
